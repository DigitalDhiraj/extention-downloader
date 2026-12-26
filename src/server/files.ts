import type { CodeMatch, CodeSearch, PackageFile } from "@/lib/files";
import { readEntries, readEntry, type ExtensionPackage } from "@/server/packages";

const TEXT_LIMIT = 1_500_000;

/** SVG is left out on purpose: it can hold scripts, so it is only ever shown as text. */
const IMAGE_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  ico: "image/x-icon",
  bmp: "image/bmp",
  avif: "image/avif",
};

export function imageType(path: string): string | null {
  return IMAGE_TYPES[path.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

export function readFile(pkg: ExtensionPackage, path: string): PackageFile | null {
  const entry = pkg.entries.find((candidate) => candidate.path === path);
  if (!entry) return null;
  if (imageType(path)) return { kind: "image", ...entry };

  const bytes = readEntry(pkg, path);
  if (!bytes) return null;
  // Text files don't contain zero bytes. Nearly every binary format does, near the start.
  if (bytes.subarray(0, 8000).includes(0)) return { kind: "binary", ...entry };

  const text = new TextDecoder().decode(bytes);
  const truncated = text.length > TEXT_LIMIT;
  return { kind: "text", ...entry, text: truncated ? text.slice(0, TEXT_LIMIT) : text, truncated };
}

const SEARCHABLE = /\.(js|mjs|cjs|jsx|ts|tsx|json|html?|css|svg|xml|txt|md|ya?ml)$/i;
const SEARCH_BUDGET = 40 * 1024 * 1024;
const MAX_MATCHES = 200;
const MAX_PER_FILE = 15;
const CONTEXT = 60;

export function searchCode(pkg: ExtensionPackage, query: string): CodeSearch {
  const wanted = (path: string) => SEARCHABLE.test(path) && !/(^|\/)_locales\//.test(path);
  const { files, complete } = readEntries(pkg, (entry) => wanted(entry.path), SEARCH_BUDGET);
  const needle = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const decoder = new TextDecoder();
  const matches: CodeMatch[] = [];

  for (const [path, bytes] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const text = decoder.decode(bytes);
    let line = 1;
    let counted = 0;
    let inFile = 0;
    for (const found of text.matchAll(needle)) {
      if (inFile++ === MAX_PER_FILE) break;
      for (
        let next = text.indexOf("\n", counted);
        next !== -1 && next < found.index;
        next = text.indexOf("\n", counted)
      ) {
        line += 1;
        counted = next + 1;
      }
      const end = found.index + found[0].length;
      matches.push({
        path,
        line,
        index: found.index,
        before: text.slice(Math.max(counted, found.index - CONTEXT), found.index).trimStart(),
        match: found[0],
        after: text.slice(end, end + CONTEXT).split("\n", 1)[0],
      });
      if (matches.length === MAX_MATCHES) return { matches, complete: false };
    }
  }
  return { matches, complete };
}
