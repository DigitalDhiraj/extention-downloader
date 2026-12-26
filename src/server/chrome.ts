import { analyseAccess } from "@/lib/access";
import type { Listing, SearchResult } from "@/lib/listing";
import { fetchText } from "@/server/http";
import { parseManifest } from "@/server/manifest";
import { StoreProblem } from "@/server/problem";

const BASE = "https://chromewebstore.google.com";

/** The store embeds its data as JSON arrays in script tags. Reading those beats scraping the markup. */
const DATA_BLOCK =
  /AF_initDataCallback\(\{key: 'ds:\d+', hash: '[^']*', data:([\s\S]*?), sideChannel: \{\}\}\);<\/script>/g;
const EXTENSION_ID = /^[a-p]{32}$/;

type Row = unknown[];

export async function fetchChromeListing(id: string): Promise<Listing> {
  const html = await fetchText(`${BASE}/detail/${id}?hl=en`);
  for (const block of readBlocks(html)) {
    if (!Array.isArray(block) || !isItem(block[0]) || block[0][0] !== id) continue;
    const listing = toListing(block[0]);
    const developer = Array.isArray(block[10]) ? block[10] : [];
    return {
      ...listing,
      version: text(block[13]) ?? listing.version,
      updatedAt: seconds(block[14]) ?? listing.updatedAt,
      developer: text(developer[5]) ?? text(developer[7]),
    };
  }

  // The data layout can change without notice, so fall back to the tags meant for link previews.
  const title = metaTag(html, "og:title")?.replace(/ - Chrome Web Store$/, "");
  if (!title || title === "Chrome Web Store") throw new StoreProblem("not-found");
  return {
    store: "chrome",
    id,
    name: title,
    summary: metaTag(html, "og:description"),
    developer: null,
    iconUrl: metaTag(html, "og:image"),
    users: null,
    rating: null,
    ratingCount: null,
    version: null,
    updatedAt: null,
  };
}

export async function searchChrome(query: string): Promise<SearchResult[]> {
  const html = await fetchText(`${BASE}/search/${encodeURIComponent(query)}?hl=en`);
  const found = new Map<string, SearchResult>();
  for (const item of readBlocks(html).flatMap((block) => collectItems(block))) {
    const listing = toListing(item);
    if (found.has(listing.id)) continue;
    const manifest = parseManifest(text(item[18]) ?? "");
    const access = manifest && analyseAccess(manifest);
    found.set(listing.id, {
      ...listing,
      access: access ? { level: access.level, headline: access.headline } : null,
    });
  }
  return [...found.values()];
}

/** A version newer than any real Chrome, so extensions with a minimum version are still served. */
export function chromePackageUrl(id: string): string {
  return `https://clients2.google.com/service/update2/crx?response=redirect&prod=chromiumcrx&prodversion=9999.0.0.0&acceptformat=crx3&x=id%3D${id}%26installsource%3Dondemand%26uc`;
}

function readBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  for (const [, json] of html.matchAll(DATA_BLOCK)) {
    try {
      blocks.push(JSON.parse(json));
    } catch {
      // Not every block is plain JSON. The ones we need are.
    }
  }
  return blocks;
}

function isItem(value: unknown): value is Row {
  return (
    Array.isArray(value) &&
    value.length > 14 &&
    typeof value[0] === "string" &&
    EXTENSION_ID.test(value[0]) &&
    typeof value[2] === "string"
  );
}

function collectItems(value: unknown): Row[] {
  if (isItem(value)) return [value];
  return Array.isArray(value) ? value.flatMap(collectItems) : [];
}

function toListing(item: Row): Listing {
  const icon = text(item[1]);
  const ratingCount = positive(item[4]);
  return {
    store: "chrome",
    id: String(item[0]),
    name: String(item[2]),
    summary: text(item[6]),
    developer: null,
    iconUrl: icon && `${icon}=s96`,
    users: positive(item[14]),
    rating: ratingCount ? positive(item[3]) : null,
    ratingCount,
    version: null,
    updatedAt: null,
  };
}

function metaTag(html: string, property: string): string | null {
  const match = html.match(new RegExp(`<meta property="${property}" content="([^"]*)"`));
  return match
    ? match[1]
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function positive(value: unknown): number | null {
  return typeof value === "number" && value > 0 ? value : null;
}

/** Dates arrive as [seconds, nanoseconds]. */
function seconds(value: unknown): string | null {
  const time = Array.isArray(value) ? positive(value[0]) : null;
  return time ? new Date(time * 1000).toISOString() : null;
}
