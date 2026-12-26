import { cache } from "react";
import type { Listing, SearchResult } from "@/lib/listing";
import type { Store } from "@/lib/stores";
import { imageType } from "@/server/files";
import type { ExtensionPackage } from "@/server/packages";
import { fetchChromeListing, searchChrome } from "@/server/chrome";
import { fetchEdgeListing, searchEdge } from "@/server/edge";
import { fetchFirefoxListing, searchFirefox } from "@/server/firefox";
import { StoreProblem } from "@/server/problem";
import { readListing, saveListing } from "@/server/records";

const HOUR = 60 * 60 * 1000;

const LISTING_SOURCES: Record<Store, (id: string) => Promise<Listing>> = {
  chrome: fetchChromeListing,
  edge: fetchEdgeListing,
  firefox: fetchFirefoxListing,
};

const SEARCH_SOURCES: Record<Store, (query: string) => Promise<SearchResult[]>> = {
  chrome: searchChrome,
  edge: searchEdge,
  firefox: searchFirefox,
};

/**
 * The store listing, from the database when it is recent enough.
 * A page and its metadata both ask for it, so `cache` keeps that to one lookup per request.
 */
export const getListing = cache(async (store: Store, id: string, maxAgeHours = 1): Promise<Listing> => {
  const saved = await readListing(store, id);
  if (saved?.fetchedAt && Date.now() - saved.fetchedAt.getTime() < maxAgeHours * HOUR) return saved.listing;
  try {
    const listing = await LISTING_SOURCES[store](id);
    await saveListing(listing);
    return listing;
  } catch (error) {
    // An older copy is better than an error page, unless the store says the extension is gone.
    const isGone = error instanceof StoreProblem && error.code === "not-found";
    if (saved?.fetchedAt && !isGone) return saved.listing;
    throw error;
  }
});

/** A listing made from the file itself, for when the store's page can't be read. */
export function listingFromPackage(pkg: ExtensionPackage): Listing {
  const icons = Object.entries(pkg.manifest.icons ?? {})
    .map(([size, path]) => ({ size: Number(size), path: String(path).replace(/^\.?\//, "") }))
    .filter(({ path }) => imageType(path) && pkg.entries.some((entry) => entry.path === path))
    .sort((a, b) => b.size - a.size);
  const iconUrl = icons[0]
    ? `/api/file/${pkg.store}/${encodeURIComponent(pkg.id)}?raw=1&path=${encodeURIComponent(icons[0].path)}`
    : null;
  return {
    store: pkg.store,
    id: pkg.id,
    name: pkg.name,
    summary: pkg.description,
    developer: null,
    iconUrl,
    users: null,
    rating: null,
    ratingCount: null,
    version: pkg.version,
    updatedAt: null,
  };
}

/** Chrome and Edge IDs look the same, so ask both stores which one knows it. */
export async function findStoreForId(id: string): Promise<Store> {
  for (const store of ["chrome", "edge"] as const) {
    try {
      await getListing(store, id);
      return store;
    } catch {
      // Not in this store, or it didn't answer. Try the next one.
    }
  }
  return "chrome";
}

const SEARCH_TTL = 10 * 60 * 1000;
const MAX_SEARCHES = 200;
const searches = new Map<string, { results: SearchResult[]; expires: number }>();

export async function searchStore(store: Store, query: string): Promise<SearchResult[]> {
  const key = `${store}:${query.toLowerCase()}`;
  const saved = searches.get(key);
  if (saved && saved.expires > Date.now()) return saved.results;

  const results = await SEARCH_SOURCES[store](query);
  searches.delete(key);
  searches.set(key, { results, expires: Date.now() + SEARCH_TTL });
  const oldest = searches.keys().next().value;
  if (searches.size > MAX_SEARCHES && oldest !== undefined) searches.delete(oldest);
  return results;
}
