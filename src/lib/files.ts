/** Shapes shared by the file API routes and the file browser. */

export type PackageFile =
  | { kind: "text"; path: string; size: number; text: string; truncated: boolean }
  | { kind: "image" | "binary"; path: string; size: number };

export type CodeMatch = {
  path: string;
  line: number;
  /** Position in the file's text, so the viewer can jump to the exact spot. */
  index: number;
  before: string;
  match: string;
  after: string;
};

export type CodeSearch = {
  matches: CodeMatch[];
  /** False when there were more matches, or more code, than one search covers. */
  complete: boolean;
};
