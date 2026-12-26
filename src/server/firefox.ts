import { analyseAccess } from "@/lib/access";
import type { Listing, SearchResult } from "@/lib/listing";
import { fetchJson } from "@/server/http";
import { StoreProblem } from "@/server/problem";

const API = "https://addons.mozilla.org/api/v5/addons";

/** Text fields come back as one entry per language, or as plain text. */
type Translated = string | Record<string, string | null> | null | undefined;

type AmoFile = {
  created: string;
  hash: string;
  size: number;
  url: string;
  permissions?: string[];
  host_permissions?: string[];
};
type AmoVersion = { version: string; file: AmoFile };
type AmoAddon = {
  slug: string;
  name: Translated;
  summary: Translated;
  icon_url?: string;
  authors?: { name: string }[];
  average_daily_users?: number;
  ratings?: { average: number; count: number };
  last_updated?: string;
  current_version?: AmoVersion;
};

export type FirefoxFile = { version: string; url: string; sha256: string | null };

export type FirefoxVersion = {
  version: string;
  releasedAt: string;
  size: number;
  permissions: string[];
};

export async function fetchFirefoxListing(id: string): Promise<Listing> {
  return toListing(await fetchAddon(id));
}

export async function searchFirefox(query: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    type: "extension",
    app: "firefox",
    page_size: "20",
    lang: "en-US",
  });
  const data = (await fetchJson(`${API}/search/?${params}`)) as { results?: AmoAddon[] };
  return (data.results ?? []).map((addon) => {
    const file = addon.current_version?.file;
    const access =
      file && analyseAccess({ permissions: file.permissions, host_permissions: file.host_permissions });
    return {
      ...toListing(addon),
      access: access ? { level: access.level, headline: access.headline } : null,
    };
  });
}

/** Firefox Add-ons keeps old versions, so any of them can be fetched. */
export async function fetchFirefoxFile(id: string, version: string | null): Promise<FirefoxFile> {
  const release = version ? await fetchRelease(id, version) : (await fetchAddon(id)).current_version;
  if (!release?.file?.url) throw new StoreProblem("not-served");
  return {
    version: release.version,
    url: release.file.url,
    sha256: release.file.hash?.startsWith("sha256:") ? release.file.hash.slice(7) : null,
  };
}

async function fetchAddon(id: string): Promise<AmoAddon> {
  const addon = (await fetchJson(`${API}/addon/${encodeURIComponent(id)}/?lang=en-US`)) as AmoAddon;
  if (!addon?.slug) throw new StoreProblem("not-found");
  return addon;
}

async function fetchRelease(id: string, version: string): Promise<AmoVersion> {
  try {
    const url = `${API}/addon/${encodeURIComponent(id)}/versions/v${encodeURIComponent(version)}/`;
    return (await fetchJson(url)) as AmoVersion;
  } catch (error) {
    const isMissing = error instanceof StoreProblem && error.code === "not-found";
    throw isMissing ? new StoreProblem("no-such-version") : error;
  }
}

export async function fetchFirefoxVersions(id: string, count: number): Promise<FirefoxVersion[]> {
  const data = (await fetchJson(
    `${API}/addon/${encodeURIComponent(id)}/versions/?page_size=${count}&lang=en-US`,
  )) as { results?: AmoVersion[] };
  return (data.results ?? []).map(({ version, file }) => ({
    version,
    releasedAt: file.created,
    size: file.size,
    permissions: [...new Set([...(file.permissions ?? []), ...(file.host_permissions ?? [])])],
  }));
}

function toListing(addon: AmoAddon): Listing {
  const ratingCount = addon.ratings?.count || null;
  return {
    store: "firefox",
    id: addon.slug,
    name: plainText(addon.name) ?? addon.slug,
    summary: plainText(addon.summary),
    developer: addon.authors?.map((author) => author.name).join(", ") || null,
    iconUrl: addon.icon_url ?? null,
    users: addon.average_daily_users || null,
    rating: ratingCount ? (addon.ratings?.average ?? null) : null,
    ratingCount,
    version: addon.current_version?.version ?? null,
    updatedAt: addon.current_version?.file.created ?? addon.last_updated ?? null,
  };
}

function plainText(value: Translated): string | null {
  const text =
    typeof value === "string"
      ? value
      : (value?.["en-US"] ?? Object.values(value ?? {}).find(Boolean) ?? null);
  if (!text) return null;
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}
