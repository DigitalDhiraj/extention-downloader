import type { Level } from "@/lib/access";
import type { Store } from "@/lib/stores";

/** What a store says about an extension. Anything the store leaves out is null. */
export type Listing = {
  store: Store;
  id: string;
  name: string;
  summary: string | null;
  developer: string | null;
  iconUrl: string | null;
  users: number | null;
  rating: number | null;
  ratingCount: number | null;
  version: string | null;
  updatedAt: string | null;
};

export type SearchResult = Listing & {
  /** Read from the manifest in the search results. Edge doesn't include one. */
  access: { level: Level; headline: string } | null;
};
