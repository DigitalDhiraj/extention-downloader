import { describeProblem, type ProblemCode } from "@/lib/problems";
import { isStore, isValidId, safeDecode, type Store } from "@/lib/stores";

export type Target = {
  store: Store;
  id: string;
  /** An older version. Only Firefox Add-ons keeps them, so this is null for the other stores. */
  version: string | null;
};

/** Checks the /[store]/[id]?v= part shared by the extension page and the API routes. */
export function readTarget(
  params: { store: string; id: string },
  version: string | null | undefined,
): Target | null {
  const id = safeDecode(params.id);
  if (!isStore(params.store) || !isValidId(params.store, id)) return null;
  const wantsVersion = params.store === "firefox" && version && /^[\w.+-]{1,60}$/.test(version);
  return { store: params.store, id, version: wantsVersion ? version : null };
}

export function badTarget(): Response {
  return Response.json({ error: "Unknown store, or the extension ID isn't valid." }, { status: 400 });
}

export function problemJson(code: ProblemCode, store: Store): Response {
  const { title, detail, status } = describeProblem(code, store);
  return Response.json({ error: `${title}. ${detail}`, code }, { status });
}
