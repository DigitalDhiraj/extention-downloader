import { after, type NextRequest } from "next/server";
import { fileStem } from "@/lib/format";
import { extensionPath, STORE_INFO, type DownloadFormat } from "@/lib/stores";
import { isAllowed } from "@/server/limits";
import { getListing } from "@/server/listings";
import { getPackage, streamPackage, zipBytes } from "@/server/packages";
import { StoreProblem, toProblemCode } from "@/server/problem";
import { recordDownload } from "@/server/records";
import { badTarget, problemJson, readTarget, type Target } from "@/server/target";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Context = { params: Promise<{ store: string; id: string }> };

/** GET /api/download/chrome/<id>?format=zip. Leave out `format` for the original CRX or XPI. */
export async function GET(request: NextRequest, { params }: Context) {
  const query = request.nextUrl.searchParams;
  const target = readTarget(await params, query.get("v"));
  if (!target) return badTarget();
  const format: DownloadFormat = query.get("format") === "zip" ? "zip" : "original";

  try {
    if (!isAllowed("package", request.headers)) throw new StoreProblem("rate-limited");
    return await sendPackage(target, format);
  } catch (error) {
    const code = toProblemCode(error);
    // Someone who clicked a link should land on a page that explains it. Scripts get JSON.
    if (request.headers.get("accept")?.includes("text/html")) {
      const page = extensionPath(target.store, target.id, target.version);
      const location = `${page}${page.includes("?") ? "&" : "?"}problem=${code}`;
      return new Response(null, { status: 303, headers: { Location: location } });
    }
    return problemJson(code, target.store);
  }
}

async function sendPackage({ store, id, version }: Target, format: DownloadFormat): Promise<Response> {
  const fileType = format === "zip" ? "zip" : STORE_INFO[store].packageType;

  let name: string;
  let fileVersion: string | null;
  let body: BodyInit;
  let length: number | null;
  try {
    const pkg = await getPackage(store, id, version);
    const bytes = format === "zip" ? zipBytes(pkg) : pkg.file;
    ({ name, version: fileVersion } = pkg);
    body = bytes;
    length = bytes.byteLength;
  } catch (error) {
    if (!(error instanceof StoreProblem) || error.code !== "too-large") throw error;
    const [stream, listing] = await Promise.all([
      streamPackage(store, id, version, format),
      getListing(store, id).catch(() => null),
    ]);
    name = listing?.name ?? id;
    fileVersion = version ?? listing?.version ?? null;
    body = stream.body;
    length = stream.length;
  }

  after(() => recordDownload({ store, id, name, version: fileVersion }, fileType));

  const headers = new Headers({
    // Chrome tries to install files sent as application/x-chrome-extension instead of saving them.
    "Content-Type": fileType === "zip" ? "application/zip" : "application/octet-stream",
    "Content-Disposition": `attachment; filename="${fileStem(name, fileVersion, id)}.${fileType}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (length !== null) headers.set("Content-Length", String(length));
  return new Response(body, { headers });
}
