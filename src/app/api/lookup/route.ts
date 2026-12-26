import type { NextRequest } from "next/server";
import { parseInput } from "@/lib/stores";
import { isAllowed } from "@/server/limits";
import { findStoreForId, getListing } from "@/server/listings";
import { toProblemCode } from "@/server/problem";
import { problemJson } from "@/server/target";

export const dynamic = "force-dynamic";

/** Turns a store link or an ID into the extension's listing. */
export async function GET(request: NextRequest) {
  const parsed = parseInput(request.nextUrl.searchParams.get("q") ?? "");
  if (parsed.kind === "unsupported") return Response.json({ error: parsed.message }, { status: 400 });
  if (parsed.kind === "empty" || parsed.kind === "search") {
    return Response.json({ error: "This isn't a store link or an extension ID." }, { status: 400 });
  }

  const fallbackStore = parsed.kind === "extension" ? parsed.store : "chrome";
  if (!isAllowed("lookup", request.headers)) return problemJson("rate-limited", fallbackStore);

  const store = parsed.kind === "extension" ? parsed.store : await findStoreForId(parsed.id);
  try {
    return Response.json({ listing: await getListing(store, parsed.id) });
  } catch (error) {
    return problemJson(toProblemCode(error), store);
  }
}
