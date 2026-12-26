import type { Manifest } from "@/lib/access";

/** Browsers accept // and block comments in manifest.json, which JSON.parse does not. */
export function parseManifest(text: string): Manifest | null {
  const source = text.replace(/^\uFEFF/, "");
  for (const candidate of [source, stripComments(source)]) {
    try {
      const value: unknown = JSON.parse(candidate);
      if (value && typeof value === "object" && !Array.isArray(value)) return value as Manifest;
    } catch {
      // Try again without comments.
    }
  }
  return null;
}

/** Matches whole strings first so that "https://…" inside a string is left alone. */
function stripComments(text: string): string {
  return text.replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (match) =>
    match.startsWith('"') ? match : "",
  );
}
