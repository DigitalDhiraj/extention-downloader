import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import type { Manifest } from "@/lib/access";
import type { DownloadFormat, Store } from "@/lib/stores";
import { chromePackageUrl } from "@/server/chrome";
import { openCrx, type Integrity } from "@/server/crx";
import { edgePackageUrl } from "@/server/edge";
import { fetchFirefoxFile } from "@/server/firefox";
import { openDownload } from "@/server/http";
import { parseManifest } from "@/server/manifest";
import { StoreProblem } from "@/server/problem";

export type PackageEntry = { path: string; size: number };

export type ExtensionPackage = {
  store: Store;
  id: string;
  name: string;
  description: string | null;
  version: string;
  manifest: Manifest;
  /** The CRX or XPI exactly as the store sent it. */
  file: Uint8Array<ArrayBuffer>;
  zipOffset: number;
  sha256: string;
  integrity: Integrity;
  entries: PackageEntry[];
};

/** Packages up to this size are opened in memory. Bigger ones are passed straight through. */
const MAX_PACKAGE = 90 * 1024 * 1024;
/** Guards against files that unpack to something enormous. */
const MAX_ENTRY = 25 * 1024 * 1024;
const CACHE_LIMIT = 250 * 1024 * 1024;
const CACHE_TTL = 20 * 60 * 1000;

type Cache = {
  ready: Map<string, { pkg: ExtensionPackage; expires: number }>;
  pending: Map<string, Promise<ExtensionPackage>>;
};

/** Pages and API routes are bundled separately, so the cache sits on globalThis to be shared. */
const shared = globalThis as typeof globalThis & { __extensionPackages?: Cache };
const cache: Cache = (shared.__extensionPackages ??= { ready: new Map(), pending: new Map() });

export function getPackage(
  store: Store,
  id: string,
  version: string | null = null,
): Promise<ExtensionPackage> {
  const key = `${store}/${id}/${version ?? "latest"}`;

  const hit = cache.ready.get(key);
  if (hit) {
    cache.ready.delete(key);
    if (hit.expires > Date.now()) {
      cache.ready.set(key, hit); // Back of the queue: the least recently used goes first.
      return Promise.resolve(hit.pkg);
    }
  }

  const running = cache.pending.get(key);
  if (running) return running;

  const job = loadPackage(store, id, version)
    .then((pkg) => {
      cache.ready.set(key, { pkg, expires: Date.now() + CACHE_TTL });
      trimCache();
      return pkg;
    })
    .finally(() => cache.pending.delete(key));
  cache.pending.set(key, job);
  return job;
}

function trimCache() {
  let total = 0;
  for (const { pkg } of cache.ready.values()) total += pkg.file.byteLength;
  for (const [key, { pkg }] of cache.ready) {
    if (total <= CACHE_LIMIT || cache.ready.size === 1) return;
    cache.ready.delete(key);
    total -= pkg.file.byteLength;
  }
}

async function findSource(store: Store, id: string, version: string | null) {
  switch (store) {
    case "chrome":
      return { url: chromePackageUrl(id), sha256: null };
    case "edge":
      return { url: edgePackageUrl(id), sha256: null };
    case "firefox":
      return fetchFirefoxFile(id, version);
  }
}

async function loadPackage(store: Store, id: string, version: string | null): Promise<ExtensionPackage> {
  const source = await findSource(store, id, version);
  const file = await downloadFile(source.url);
  const sha256 = createHash("sha256").update(file).digest("hex");

  const { zipOffset, integrity } =
    store === "firefox"
      ? { zipOffset: 0, integrity: checkChecksum(sha256, source.sha256) }
      : openCrx(file, store, id);
  if (integrity.status === "failed") {
    console.warn(`${store}/${id}: ${integrity.detail}`);
    throw new StoreProblem("tampered");
  }

  const entries = listEntries(file.subarray(zipOffset));
  const manifest = parseManifest(readTextFrom(file.subarray(zipOffset), "manifest.json") ?? "");
  if (!manifest) throw new StoreProblem("bad-package");

  const messages = readMessages(file.subarray(zipOffset), entries, manifest);
  return {
    store,
    id,
    name: translate(manifest.name, messages) ?? id,
    description: translate(manifest.description, messages),
    version: String(manifest.version ?? ""),
    manifest,
    file,
    zipOffset,
    sha256,
    integrity,
    entries,
  };
}

async function downloadFile(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const { total, chunks, cancel } = await openDownload(url);
  if (total !== null && total > MAX_PACKAGE) {
    cancel();
    throw new StoreProblem("too-large");
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of chunks) {
    size += chunk.byteLength;
    if (size > MAX_PACKAGE) throw new StoreProblem("too-large");
    parts.push(chunk);
  }
  const file = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    file.set(part, offset);
    offset += part.byteLength;
  }
  return file;
}

function checkChecksum(actual: string, published: string | null): Integrity {
  if (!published) {
    return {
      status: "unknown",
      title: "No checksum to compare",
      detail: "Mozilla didn't publish one for this file.",
    };
  }
  return actual === published
    ? {
        status: "verified",
        title: "Checksum matches",
        detail: "Same SHA-256 that Mozilla publishes for this version.",
      }
    : {
        status: "failed",
        title: "Checksum doesn't match",
        detail: "The file differs from the one Mozilla published.",
      };
}

/** The package as a plain ZIP: the same bytes with the CRX signature header taken off. */
export function zipBytes(pkg: ExtensionPackage): Uint8Array<ArrayBuffer> {
  return pkg.file.subarray(pkg.zipOffset);
}

export function readEntry(pkg: ExtensionPackage, path: string): Uint8Array | null {
  const entry = pkg.entries.find((candidate) => candidate.path === path);
  if (!entry) return null;
  if (entry.size > MAX_ENTRY) throw new StoreProblem("too-large");
  return unzip(zipBytes(pkg), (name) => name === path)[path] ?? null;
}

/** Unpacks several files in one pass, stopping once `budget` bytes have been picked. */
export function readEntries(
  pkg: ExtensionPackage,
  wanted: (entry: PackageEntry) => boolean,
  budget: number,
): { files: Record<string, Uint8Array>; complete: boolean } {
  const chosen = new Set<string>();
  let total = 0;
  let complete = true;
  for (const entry of pkg.entries.filter(wanted).sort((a, b) => a.size - b.size)) {
    if (total + entry.size > budget) {
      complete = false;
      break;
    }
    total += entry.size;
    chosen.add(entry.path);
  }
  return { files: unzip(zipBytes(pkg), (name) => chosen.has(name)), complete };
}

/** For packages too big to hold in memory. They can't be checked first, so getPackage is always tried before this. */
export async function streamPackage(
  store: Store,
  id: string,
  version: string | null,
  format: DownloadFormat,
): Promise<{ body: ReadableStream<Uint8Array>; length: number | null }> {
  const source = await findSource(store, id, version);
  const { total, chunks } = await openDownload(source.url);
  const stripHeader = format === "zip" && store !== "firefox";
  const parts = stripHeader ? withoutCrxHeader(chunks) : chunks;

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await parts.next();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await parts.return();
    },
  });
  return { body, length: stripHeader ? null : total };
}

async function* withoutCrxHeader(
  chunks: AsyncGenerator<Uint8Array, void, void>,
): AsyncGenerator<Uint8Array, void, void> {
  let head = new Uint8Array(0);
  let started = false;
  for await (const chunk of chunks) {
    if (started) {
      yield chunk;
      continue;
    }
    const joined = new Uint8Array(head.byteLength + chunk.byteLength);
    joined.set(head);
    joined.set(chunk, head.byteLength);
    head = joined;
    if (head.byteLength < 12) continue;
    const zipOffset = 12 + new DataView(head.buffer).getUint32(8, true);
    if (head.byteLength <= zipOffset) continue;
    started = true;
    yield head.subarray(zipOffset);
  }
}

function listEntries(zip: Uint8Array): PackageEntry[] {
  const entries: PackageEntry[] = [];
  unzip(zip, (path, size) => {
    if (!path.endsWith("/")) entries.push({ path, size });
    return false;
  });
  return entries;
}

function unzip(zip: Uint8Array, pick: (path: string, size: number) => boolean): Record<string, Uint8Array> {
  try {
    return unzipSync(zip, { filter: (file) => pick(file.name, file.originalSize) });
  } catch {
    throw new StoreProblem("bad-package");
  }
}

function readTextFrom(zip: Uint8Array, path: string): string | null {
  const bytes = unzip(zip, (name, size) => name === path && size <= MAX_ENTRY)[path];
  return bytes ? new TextDecoder().decode(bytes) : null;
}

/** Names like "__MSG_appName__" point into the extension's own translation files. */
function readMessages(zip: Uint8Array, entries: PackageEntry[], manifest: Manifest): Map<string, string> {
  const messages = new Map<string, string>();
  if (!manifest.default_locale) return messages;
  const path = `_locales/${manifest.default_locale}/messages.json`;
  if (!entries.some((entry) => entry.path === path)) return messages;
  const table = parseManifest(readTextFrom(zip, path) ?? "") as Record<string, { message?: unknown }> | null;
  for (const [key, entry] of Object.entries(table ?? {})) {
    if (typeof entry?.message === "string") messages.set(key.toLowerCase(), entry.message);
  }
  return messages;
}

function translate(value: string | undefined, messages: Map<string, string>): string | null {
  if (typeof value !== "string") return null;
  const translated = value.replace(
    /__MSG_(\w+)__/g,
    (_, key: string) => messages.get(key.toLowerCase()) ?? "",
  );
  return translated.trim() || null;
}
