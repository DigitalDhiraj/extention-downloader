import type { Listing, SearchResult } from "@/lib/listing";
import { fetchJson } from "@/server/http";
import { StoreProblem } from "@/server/problem";

const BASE = "https://microsoftedge.microsoft.com/addons";

type EdgeDetails = {
  name?: string;
  shortDescription?: string;
  developer?: string;
  logoUrl?: string;
  activeInstallCount?: number;
  averageRating?: number;
  ratingCount?: number;
  version?: string;
  lastUpdateDate?: number;
};

type EdgeSearch = {
  extensionList?: {
    crxId?: string;
    name?: string;
    shortDescription?: string;
    developerName?: string;
    logoUrl?: string;
    activeInstallCount?: number;
    averageRating?: number;
    noOfRatings?: number;
  }[];
};

export async function fetchEdgeListing(id: string): Promise<Listing> {
  const details = (await fetchJson(`${BASE}/getproductdetailsbycrxid/${id}?hl=en-US&gl=US`)) as EdgeDetails;
  if (!details?.name) throw new StoreProblem("not-found");
  return {
    store: "edge",
    id,
    name: details.name,
    summary: details.shortDescription || null,
    developer: details.developer || null,
    iconUrl: absoluteIcon(details.logoUrl),
    users: details.activeInstallCount || null,
    rating: details.ratingCount ? (details.averageRating ?? null) : null,
    ratingCount: details.ratingCount || null,
    version: details.version || null,
    updatedAt: details.lastUpdateDate ? new Date(details.lastUpdateDate * 1000).toISOString() : null,
  };
}

export async function searchEdge(query: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    hl: "en-US",
    gl: "US",
    filteredCategories: "Edge-Extensions",
    filteredAddon: "1",
    filterFeaturedAddons: "false",
    filteredRating: "0",
    sortBy: "Relevance",
    pgNo: "1",
    Query: query,
  });
  const data = (await fetchJson(`${BASE}/v4/getfilteredorderedsearch?${params}`)) as EdgeSearch;
  return (data.extensionList ?? []).flatMap((item) =>
    item.crxId && item.name
      ? [
          {
            store: "edge" as const,
            id: item.crxId,
            name: item.name,
            summary: item.shortDescription || null,
            developer: item.developerName || null,
            iconUrl: absoluteIcon(item.logoUrl),
            users: item.activeInstallCount || null,
            rating: item.noOfRatings ? (item.averageRating ?? null) : null,
            ratingCount: item.noOfRatings || null,
            version: null,
            updatedAt: null,
            access: null,
          },
        ]
      : [],
  );
}

export function edgePackageUrl(id: string): string {
  return `https://edge.microsoft.com/extensionwebstorebase/v1/crx?response=redirect&prod=chromiumcrx&prodchannel=&x=id%3D${id}%26installsource%3Dondemand%26uc`;
}

function absoluteIcon(url: string | undefined): string | null {
  if (!url) return null;
  return url.startsWith("//") ? `https:${url}` : url;
}
