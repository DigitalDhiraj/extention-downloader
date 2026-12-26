import { analyseAccess, type AccessReport } from "@/lib/access";
import { STORE_INFO } from "@/lib/stores";
import type { Integrity } from "@/server/crx";
import { readEntries, type ExtensionPackage } from "@/server/packages";

export type FileGroup = { label: string; count: number; size: number };

export type CodeFindings = {
  scannedFiles: number;
  /** False when the package has more code than we scan in one go. */
  complete: boolean;
  evalFiles: string[];
  obfuscatedFiles: string[];
  remoteScripts: { path: string; url: string }[];
  addresses: { host: string; count: number }[];
};

export type PackageReport = {
  version: string;
  manifestVersion: number | null;
  minimumBrowser: string | null;
  size: number;
  unpackedSize: number;
  sha256: string;
  integrity: Integrity;
  access: AccessReport;
  groups: FileGroup[];
  code: CodeFindings;
};

const SCAN_BUDGET = 24 * 1024 * 1024;
const CODE_FILE = /\.(js|mjs|cjs|html?)$/i;

const reports = new WeakMap<ExtensionPackage, Promise<PackageReport>>();

/** Reports are kept for as long as the package itself stays in the cache. */
export function inspectPackage(pkg: ExtensionPackage): Promise<PackageReport> {
  const existing = reports.get(pkg);
  if (existing) return existing;
  const report = buildReport(pkg);
  reports.set(pkg, report);
  return report;
}

async function buildReport(pkg: ExtensionPackage): Promise<PackageReport> {
  const { manifest } = pkg;
  const gecko = manifest.browser_specific_settings?.gecko ?? manifest.applications?.gecko;
  const minimum = pkg.store === "firefox" ? gecko?.strict_min_version : manifest.minimum_chrome_version;
  return {
    version: pkg.version,
    manifestVersion: typeof manifest.manifest_version === "number" ? manifest.manifest_version : null,
    minimumBrowser: minimum ? `${STORE_INFO[pkg.store].browser} ${String(minimum).split(".")[0]}` : null,
    size: pkg.file.byteLength,
    unpackedSize: pkg.entries.reduce((total, entry) => total + entry.size, 0),
    sha256: pkg.sha256,
    integrity: pkg.integrity,
    access: analyseAccess(manifest),
    groups: groupFiles(pkg),
    code: await scanCode(pkg),
  };
}

const GROUPS: [label: string, pattern: RegExp][] = [
  ["Translations", /(^|\/)_locales\//],
  ["JavaScript", /\.(js|mjs|cjs)$/i],
  ["WebAssembly", /\.wasm$/i],
  ["Images", /\.(png|jpe?g|gif|svg|webp|ico|avif|bmp)$/i],
  ["Fonts", /\.(woff2?|ttf|otf|eot)$/i],
  ["HTML and CSS", /\.(html?|css)$/i],
  ["Audio and video", /\.(mp3|wav|ogg|mp4|webm|m4a)$/i],
  ["Text and data", /\.(json|txt|csv|tsv|xml|ya?ml|md|config|conf|dat|list|map)$/i],
];

function groupFiles(pkg: ExtensionPackage): FileGroup[] {
  const groups = new Map<string, FileGroup>();
  for (const { path, size } of pkg.entries) {
    const label = GROUPS.find(([, pattern]) => pattern.test(path))?.[0] ?? "Everything else";
    const group = groups.get(label) ?? { label, count: 0, size: 0 };
    group.count += 1;
    group.size += size;
    groups.set(label, group);
  }
  return [...groups.values()].sort((a, b) => b.size - a.size);
}

const EVAL = /(?<![\w$.])eval\s*\(|\bnew\s+Function\s*\((?!\s*["']return this["']\s*\))/;
const OBFUSCATED_NAME = /\b_0x[0-9a-f]{4,6}\b/g;
const REMOTE_SCRIPT = /<script\b[^>]*\bsrc\s*=\s*["']((?:https?:)?\/\/[^"']+)/gi;
const ADDRESS = /\bhttps?:\/\/([a-z0-9.-]+\.[a-z]{2,}|\d{1,3}(?:\.\d{1,3}){3})(?![a-z0-9.-])/gi;
/** Named in code as identifiers or licence links, never contacted. */
const REFERENCE_HOST =
  /(^|\.)(w3\.org|whatwg\.org|schema\.org|json-schema\.org|purl\.org|ietf\.org|unicode\.org|ecma-international\.org|opensource\.org|apache\.org|example\.(com|org|net))$|^(127\.0\.0\.1|0\.0\.0\.0)$/;

async function scanCode(pkg: ExtensionPackage): Promise<CodeFindings> {
  const { files, complete } = readEntries(pkg, (entry) => CODE_FILE.test(entry.path), SCAN_BUDGET);
  const findings: CodeFindings = {
    scannedFiles: Object.keys(files).length,
    complete,
    evalFiles: [],
    obfuscatedFiles: [],
    remoteScripts: [],
    addresses: [],
  };
  const hosts = new Map<string, number>();
  const decoder = new TextDecoder();

  for (const [path, bytes] of Object.entries(files)) {
    const source = decoder.decode(bytes);
    if (EVAL.test(source)) findings.evalFiles.push(path);
    if ((source.match(OBFUSCATED_NAME)?.length ?? 0) > 50) findings.obfuscatedFiles.push(path);
    if (/\.html?$/i.test(path)) {
      for (const [, url] of source.matchAll(REMOTE_SCRIPT)) findings.remoteScripts.push({ path, url });
    }
    for (const [, match] of source.matchAll(ADDRESS)) {
      const host = match.toLowerCase().replace(/^www\./, "");
      if (!REFERENCE_HOST.test(host)) hosts.set(host, (hosts.get(host) ?? 0) + 1);
    }
    // Large packages take a moment, so let other requests in between files.
    await new Promise((resolve) => setImmediate(resolve));
  }

  findings.addresses = [...hosts]
    .map(([host, count]) => ({ host, count }))
    .sort((a, b) => b.count - a.count || a.host.localeCompare(b.host));
  return findings;
}
