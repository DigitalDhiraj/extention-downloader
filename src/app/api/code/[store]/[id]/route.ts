import type { NextRequest } from "next/server";
import { searchCode } from "@/server/files";
import { isAllowed } from "@/server/limits";
import { getPackage } from "@/server/packages";
import { toProblemCode } from "@/server/problem";
import { badTarget, problemJson, readTarget } from "@/server/target";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ store: string; id: string }> };

/** Finds text inside a package's source files. */
export async function GET(request: NextRequest, { params }: Context) {
  const query = request.nextUrl.searchParams;
  const target = readTarget(await params, query.get("v"));
  if (!target) return badTarget();
  const { store, id, version } = target;
  if (!isAllowed("code", request.headers)) return problemJson("rate-limited", store);

  const text = query.get("q")?.trim() ?? "";
  if (text.length < 2 || text.length > 100) {
    return Response.json({ error: "Search for 2 to 100 characters." }, { status: 400 });
  }
  try {
    return Response.json(searchCode(await getPackage(store, id, version), text));
  } catch (error) {
    return problemJson(toProblemCode(error), store);
  }
}
