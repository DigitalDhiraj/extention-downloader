export const STORES = ["chrome", "edge", "firefox"] as const;
export type Store = (typeof STORES)[number];

type StoreInfo = {
  /** What the store calls itself. */
  label: string;
  browser: string;
  owner: string;
  packageType: "crx" | "xpi";
};

export const STORE_INFO: Record<Store, StoreInfo> = {
  chrome: { label: "Chrome Web Store", browser: "Chrome", owner: "Google", packageType: "crx" },
  edge: { label: "Edge Add-ons", browser: "Edge", owner: "Microsoft", packageType: "crx" },
  firefox: { label: "Firefox Add-ons", browser: "Firefox", owner: "Mozilla", packageType: "xpi" },
};

/** The store's name as it reads in the middle of a sentence. */
export function storeName(store: Store): string {
  return store === "chrome" ? "the Chrome Web Store" : STORE_INFO[store].label;
}

const CHROMIUM_ID = /^[a-p]{32}$/;
/** Firefox add-ons go by a slug, an email-style ID or a {uuid}. */
const FIREFOX_ID = /^(?!\.+$)[^\s/\\?#%<>"']{1,255}$/u;
const FIREFOX_GUID = /^(\{[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\}|[\w.-]+@[\w.-]+)$/i;

export function isStore(value: string): value is Store {
  return (STORES as readonly string[]).includes(value);
}

export function isValidId(store: Store, id: string): boolean {
  return store === "firefox" ? FIREFOX_ID.test(id) : CHROMIUM_ID.test(id);
}

export function extensionPath(store: Store, id: string, version?: string | null): string {
  const base = `/extension/${store}/${encodeURIComponent(id)}`;
  return version ? `${base}?v=${encodeURIComponent(version)}` : base;
}

export type DownloadFormat = "original" | "zip";

export function downloadPath(
  store: Store,
  id: string,
  format: DownloadFormat,
  version?: string | null,
): string {
  const query = new URLSearchParams({ format });
  if (version) query.set("v", version);
  return `/api/download/${store}/${encodeURIComponent(id)}?${query}`;
}

export function storePageUrl(store: Store, id: string): string {
  const safeId = encodeURIComponent(id);
  switch (store) {
    case "chrome":
      return `https://chromewebstore.google.com/detail/${safeId}`;
    case "edge":
      return `https://microsoftedge.microsoft.com/addons/detail/${safeId}`;
    case "firefox":
      return `https://addons.mozilla.org/firefox/addon/${safeId}/`;
  }
}

export type ParsedInput =
  | { kind: "empty" }
  | { kind: "extension"; store: Store; id: string }
  /** A 32-letter ID with no link. Chrome and Edge share the format, so the store is unknown. */
  | { kind: "bare-id"; id: string }
  | { kind: "search"; query: string }
  | { kind: "unsupported"; message: string };

const NOT_AN_EXTENSION_PAGE =
  "That link is from the store, but it isn't an extension's page. Open the extension and copy the link from there.";

export function parseInput(raw: string): ParsedInput {
  const text = raw.trim();
  if (!text) return { kind: "empty" };
  if (CHROMIUM_ID.test(text)) return { kind: "bare-id", id: text };
  if (FIREFOX_GUID.test(text)) return { kind: "extension", store: "firefox", id: text };

  const url = toUrl(text);
  if (!url) return { kind: "search", query: text.slice(0, 100) };
  return parseUrl(url);
}

function toUrl(text: string): URL | null {
  if (/\s/.test(text)) return null;
  // Some servers and chat apps squash "https://" to "https:/".
  let candidate = text.replace(/^(https?):\/(?!\/)/i, "$1://");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    const looksLikeDomain = /^([a-z0-9-]+\.)+[a-z]{2,}\//i.test(candidate);
    if (!looksLikeDomain) return null;
    candidate = `https://${candidate}`;
  }
  try {
    return new URL(candidate);
  } catch {
    return null;
  }
}

function parseUrl(url: URL): ParsedInput {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean).map(safeDecode);
  const chromiumId = segments.find((segment) => CHROMIUM_ID.test(segment));

  switch (host) {
    case "chromewebstore.google.com":
    case "chrome.google.com":
      return chromiumId
        ? { kind: "extension", store: "chrome", id: chromiumId }
        : { kind: "unsupported", message: NOT_AN_EXTENSION_PAGE };

    case "microsoftedge.microsoft.com":
      return chromiumId
        ? { kind: "extension", store: "edge", id: chromiumId }
        : { kind: "unsupported", message: NOT_AN_EXTENSION_PAGE };

    case "addons.mozilla.org": {
      const id = segments[segments.indexOf("addon") + 1];
      return segments.includes("addon") && id && isValidId("firefox", id)
        ? { kind: "extension", store: "firefox", id }
        : { kind: "unsupported", message: NOT_AN_EXTENSION_PAGE };
    }

    case "addons.opera.com":
      return {
        kind: "unsupported",
        message:
          "Opera's store isn't supported. Most Opera add-ons are in the Chrome Web Store too, so try searching by name.",
      };
    case "apps.apple.com":
      return {
        kind: "unsupported",
        message: "Safari extensions come inside App Store apps, so there is no separate file to download.",
      };
    case "marketplace.visualstudio.com":
      return {
        kind: "unsupported",
        message: "That's a VS Code extension. Only browser extensions work here.",
      };
  }

  // chrome://extensions/?id=…, edge://extensions/?id=… and chrome-extension://…/page.html
  const localId = url.searchParams.get("id") ?? url.host;
  if (
    /^(chrome|edge|brave|opera|vivaldi|chrome-extension|extension):$/.test(url.protocol) &&
    CHROMIUM_ID.test(localId)
  ) {
    return { kind: "bare-id", id: localId };
  }

  return {
    kind: "unsupported",
    message: "That link isn't from the Chrome Web Store, Edge Add-ons or Firefox Add-ons.",
  };
}

/** Route params and pasted links can hold broken escapes, which make decodeURIComponent throw. */
export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
