import type { NextRequest } from "next/server";
import { imageType, readFile } from "@/server/files";
import { isAllowed } from "@/server/limits";
import { getPackage, readEntry } from "@/server/packages";
import { toProblemCode } from "@/server/problem";
import { badTarget, problemJson, readTarget } from "@/server/target";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ store: string; id: string }> };

/** One file from a package, as JSON. Add `raw=1` to get an image itself. */
export async function GET(request: NextRequest, { params }: Context) {
  const query = request.nextUrl.searchParams;
  const target = readTarget(await params, query.get("v"));
  if (!target) return badTarget();
  const { store, id, version } = target;
  if (!isAllowed("file", request.headers)) return problemJson("rate-limited", store);

  const path = query.get("path") ?? "";
  try {
    const pkg = await getPackage(store, id, version);
    if (query.get("raw") === "1") {
      const type = imageType(path);
      const bytes = type && readEntry(pkg, path);
      if (!type || !bytes) return Response.json({ error: "No such image in this package." }, { status: 404 });
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": type,
          "Cache-Control": "private, max-age=600",
          // Files inside an extension are untrusted. Never let one run on this site.
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const file = readFile(pkg, path);
    if (!file) return Response.json({ error: "No such file in this package." }, { status: 404 });
    return Response.json(file);
  } catch (error) {
    return problemJson(toProblemCode(error), store);
  }
}
