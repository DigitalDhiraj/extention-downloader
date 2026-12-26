import { strToU8, Zip, ZipPassThrough } from "fflate";
import type { NextRequest } from "next/server";
import { BULK_LIMIT } from "@/lib/bulk";
import { fileStem } from "@/lib/format";
import { describeProblem } from "@/lib/problems";
import { isStore, isValidId, STORE_INFO, type DownloadFormat, type Store } from "@/lib/stores";
import { isAllowed } from "@/server/limits";
import { getPackage, zipBytes } from "@/server/packages";
import { toProblemCode } from "@/server/problem";
import { recordDownload } from "@/server/records";
import { problemJson } from "@/server/target";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Item = { store: Store; id: string };

/** Packs several extensions into one ZIP. Takes form fields: `item` as "store/id", repeated, and `format`. */
export async function POST(request: NextRequest) {
  if (!isAllowed("bulk", request.headers)) return problemJson("rate-limited", "chrome");

  const form = await request.formData().catch(() => null);
  const items = readItems(form?.getAll("item") ?? []);
  if (items.length === 0) {
    return Response.json({ error: "Add at least one extension." }, { status: 400 });
  }
  const format: DownloadFormat = form?.get("format") === "zip" ? "zip" : "original";
  const today = new Date().toISOString().slice(0, 10);

  return new Response(packAll(items, format), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="extensions-${today}.zip"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function readItems(values: FormDataEntryValue[]): Item[] {
  const items = new Map<string, Item>();
  for (const value of values) {
    if (typeof value !== "string") continue;
    const slash = value.indexOf("/");
    const store = value.slice(0, slash);
    const id = value.slice(slash + 1);
    if (isStore(store) && isValidId(store, id)) items.set(value, { store, id });
  }
  return [...items.values()].slice(0, BULK_LIMIT);
}

/**
 * Fetches one package each time the browser is ready for more, so only a package or two is in
 * memory however long the list is.
 */
function packAll(items: Item[], format: DownloadFormat): ReadableStream<Uint8Array> {
  const queue = [...items];
  const usedNames = new Set<string>();
  const missing: string[] = [];
  let zip: Zip;

  const add = (name: string, bytes: Uint8Array) => {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(bytes, true);
  };

  const addPackage = async ({ store, id }: Item): Promise<boolean> => {
    const fileType = format === "zip" ? "zip" : STORE_INFO[store].packageType;
    try {
      const pkg = await getPackage(store, id);
      const stem = fileStem(pkg.name, pkg.version, id);
      // The same extension often comes from two stores with the same name and version.
      let name = usedNames.has(stem) ? `${stem}-${store}` : stem;
      for (let copy = 2; usedNames.has(name); copy++) name = `${stem}-${store}-${copy}`;
      usedNames.add(name);
      add(`${name}.${fileType}`, format === "zip" ? zipBytes(pkg) : pkg.file);
      await recordDownload({ store, id, name: pkg.name, version: pkg.version }, fileType);
      return true;
    } catch (error) {
      const { title } = describeProblem(toProblemCode(error), store);
      missing.push(`${STORE_INFO[store].label} ${id}: ${title}`);
      return false;
    }
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      zip = new Zip((error, chunk, final) => {
        if (error) return controller.error(error);
        controller.enqueue(chunk);
        if (final) controller.close();
      });
    },
    async pull() {
      // Keep going until something has been written, otherwise the stream would never ask again.
      for (let item = queue.shift(); item; item = queue.shift()) {
        if (await addPackage(item)) return;
      }
      if (missing.length > 0) {
        add("not-included.txt", strToU8(`These couldn't be downloaded:\n\n${missing.join("\n")}\n`));
      }
      zip.end();
    },
  });
}
