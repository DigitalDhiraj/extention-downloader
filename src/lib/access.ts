/**
 * Turns an extension's manifest into plain sentences about what it can reach.
 *
 * Every title starts with a verb so it reads on its own ("See the address of every open tab")
 * and also after "Can …" in a headline.
 */

export type Level = "high" | "medium" | "low";

export type AccessItem = {
  level: Level;
  title: string;
  detail: string | null;
  /** The manifest entry this comes from, e.g. "tabs". */
  source: string;
};

export type AccessReport = {
  level: Level;
  /** One sentence that sums up the most far-reaching access. */
  headline: string;
  items: AccessItem[];
  /** Things the extension can ask for later, with a prompt. */
  optional: AccessItem[];
  /** Sites it can reach. Empty when it can reach every site. */
  sites: string[];
  reachesEverySite: boolean;
};

export type Manifest = {
  manifest_version?: number;
  name?: string;
  version?: string;
  description?: string;
  default_locale?: string;
  minimum_chrome_version?: string;
  icons?: Record<string, string>;
  permissions?: unknown;
  optional_permissions?: unknown;
  host_permissions?: unknown;
  optional_host_permissions?: unknown;
  content_scripts?: unknown;
  chrome_url_overrides?: Record<string, unknown>;
  chrome_settings_overrides?: Record<string, unknown>;
  devtools_page?: unknown;
  browser_specific_settings?: { gecko?: { strict_min_version?: string } };
  applications?: { gecko?: { strict_min_version?: string } };
};

type Rule = { level: Level; title: string; detail?: string; highOnEverySite?: boolean };

const RULES: Record<string, Rule> = {
  // Reaches well beyond a single page
  debugger: {
    level: "high",
    title: "Take over tabs with the browser's debugging tools",
    detail: "This can read and change anything in a page, including its network traffic.",
  },
  nativeMessaging: {
    level: "high",
    title: "Talk to programs installed on your computer",
    detail: "It only works if a companion app is installed too.",
  },
  proxy: { level: "high", title: "Send your internet traffic through another server" },
  vpnProvider: { level: "high", title: "Act as a VPN for your device" },
  history: { level: "high", title: "Read and delete your browsing history" },
  clipboardRead: { level: "high", title: "Read what you copy" },
  webAuthenticationProxy: { level: "high", title: "Handle passkey and security key sign-ins" },
  userScripts: {
    level: "high",
    title: "Run scripts that aren't part of the package",
    detail: "Script managers need this. The scripts you add later can't be checked here.",
  },
  pageCapture: { level: "high", title: "Save complete copies of the pages you open" },

  // Sees or changes part of what you do
  cookies: {
    level: "medium",
    title: "Read and change cookies",
    detail: "Limited to the sites it can reach. Cookies are what keep you signed in.",
    highOnEverySite: true,
  },
  webRequest: {
    level: "medium",
    title: "See the requests your browser sends",
    detail: "Limited to the sites it can reach.",
  },
  webRequestBlocking: {
    level: "medium",
    title: "Block or change requests before they are sent",
    detail: "Limited to the sites it can reach.",
  },
  webRequestAuthProvider: { level: "medium", title: "Answer sign-in prompts from websites and proxies" },
  declarativeNetRequest: {
    level: "medium",
    title: "Block or redirect requests with a list of rules",
    detail: "The browser applies the rules itself, so the extension doesn't see the requests.",
  },
  declarativeNetRequestFeedback: { level: "medium", title: "See which requests its rules matched" },
  tabs: { level: "medium", title: "See the address and title of every open tab" },
  webNavigation: { level: "medium", title: "See which pages you go to, as you go" },
  topSites: { level: "medium", title: "See the sites you visit most" },
  sessions: { level: "medium", title: "See recently closed tabs and tabs open on your other devices" },
  bookmarks: { level: "medium", title: "Read and change your bookmarks" },
  downloads: { level: "medium", title: "Start, open and manage downloads" },
  "downloads.open": { level: "medium", title: "Open files you have downloaded" },
  browsingData: { level: "medium", title: "Clear your history, cookies and saved data" },
  contentSettings: {
    level: "medium",
    title: "Change site settings such as camera, microphone and JavaScript",
  },
  privacy: { level: "medium", title: "Change the browser's privacy settings" },
  browserSettings: { level: "medium", title: "Change the browser's settings" },
  management: { level: "medium", title: "See, turn off and remove your other extensions" },
  desktopCapture: {
    level: "medium",
    title: "Capture your screen, a window or a tab",
    detail: "The browser asks you what to share each time.",
  },
  tabCapture: { level: "medium", title: "Record the picture and sound of a tab" },
  geolocation: { level: "medium", title: "Find out where you are" },
  "identity.email": { level: "medium", title: "See the email address of your browser account" },
  find: { level: "medium", title: "Search the text of your open tabs" },
  devtools: { level: "medium", title: "Add developer tools that can read your open tabs" },
  readingList: { level: "medium", title: "Read and change your reading list" },
  pkcs11: { level: "medium", title: "Use smart cards and security devices" },
  certificateProvider: { level: "medium", title: "Provide certificates used to sign in" },
  documentScan: { level: "medium", title: "Use connected document scanners" },
  "system.storage": { level: "medium", title: "See and eject storage devices" },
  contextualIdentities: { level: "medium", title: "See and change your container tabs" },

  // Housekeeping
  activeTab: {
    level: "low",
    title: "Use the page you are on, only when you click the extension",
  },
  scripting: {
    level: "low",
    title: "Run its own code on pages it can reach",
    detail: "This doesn't add any sites by itself.",
  },
  declarativeNetRequestWithHostAccess: {
    level: "low",
    title: "Block or redirect requests on sites it can already reach",
  },
  storage: { level: "low", title: "Save its settings in your browser" },
  unlimitedStorage: { level: "low", title: "Save more data than the usual limit" },
  alarms: { level: "low", title: "Run tasks on a timer" },
  contextMenus: { level: "low", title: "Add items to the right-click menu" },
  menus: { level: "low", title: "Add items to browser menus" },
  "menus.overrideContext": { level: "low", title: "Replace the right-click menu on its own pages" },
  notifications: { level: "low", title: "Show notifications" },
  identity: { level: "low", title: "Ask you to sign in with an online account" },
  idle: { level: "low", title: "Notice when you step away from the computer" },
  offscreen: { level: "low", title: "Use a hidden page for background work" },
  sidePanel: { level: "low", title: "Show its own side panel" },
  clipboardWrite: { level: "low", title: "Put text on your clipboard" },
  "downloads.ui": { level: "low", title: "Hide the browser's download bubble" },
  "downloads.shelf": { level: "low", title: "Hide the browser's download bar" },
  favicon: { level: "low", title: "Show the icons of websites" },
  fontSettings: { level: "low", title: "Read and change the browser's fonts" },
  gcm: { level: "low", title: "Receive push messages" },
  power: { level: "low", title: "Keep the computer awake" },
  search: { level: "low", title: "Search with your default search engine" },
  tabGroups: { level: "low", title: "See and change tab groups" },
  tabHide: { level: "low", title: "Hide and show tabs" },
  theme: { level: "low", title: "Change how the browser looks" },
  tts: { level: "low", title: "Read text aloud" },
  ttsEngine: { level: "low", title: "Act as a text-to-speech voice" },
  background: { level: "low", title: "Keep running after you close the browser window" },
  dns: { level: "low", title: "Look up the server behind a web address" },
  publicSuffix: { level: "low", title: "Work out which site an address belongs to" },
  captivePortal: { level: "low", title: "Notice when you are on a Wi-Fi sign-in page" },
  trialML: { level: "low", title: "Run AI models on your device" },
  wallpaper: { level: "low", title: "Change the ChromeOS wallpaper" },
  printing: { level: "low", title: "Print documents on ChromeOS" },
  printerProvider: { level: "low", title: "Add printers on ChromeOS" },
  "system.cpu": { level: "low", title: "Read basic details about the processor" },
  "system.memory": { level: "low", title: "Read how much memory is free" },
  "system.display": { level: "low", title: "Read details about your screens" },
  "accessibilityFeatures.read": { level: "low", title: "Read your accessibility settings" },
  "accessibilityFeatures.modify": { level: "low", title: "Change your accessibility settings" },
};

const LEVEL_ORDER: Record<Level, number> = { high: 0, medium: 1, low: 2 };

export function analyseAccess(manifest: Manifest): AccessReport {
  const required = strings(manifest.permissions);
  const hostPermissions = strings(manifest.host_permissions);
  const scriptMatches = contentScriptMatches(manifest.content_scripts);

  const patterns = [...required.filter(isHostPattern), ...hostPermissions, ...scriptMatches];
  const hosts = patterns.map(hostOf).filter((host): host is string => host !== null);
  const reachesEverySite = hosts.includes("*");
  const sites = reachesEverySite
    ? []
    : [...new Set(hosts.filter((host) => host !== "file").map(tidyHost))].sort();

  const items: AccessItem[] = [];

  if (reachesEverySite) {
    items.push({
      level: "high",
      title: "Read and change every page you open",
      detail: "That includes what you type and what you see while signed in.",
      source: siteSource(required, hostPermissions, scriptMatches),
    });
  } else if (sites.length > 0) {
    items.push({
      level: "medium",
      title:
        sites.length <= 3
          ? `Read and change pages on ${sites.join(sites.length === 2 ? " and " : ", ")}`
          : `Read and change pages on ${sites.length} sites`,
      detail:
        sites.length <= 3 ? null : sites.slice(0, 12).join(", ") + (sites.length > 12 ? " and more" : ""),
      source: siteSource(required, hostPermissions, scriptMatches),
    });
  }

  if (hosts.includes("file")) {
    items.push({
      level: "medium",
      title: "Read files you open in the browser from your computer",
      detail: "Chrome and Edge only allow this after you turn it on in the extension's settings.",
      source: "file://",
    });
  }

  for (const permission of new Set(required.filter((value) => !isHostPattern(value)))) {
    items.push(describePermission(permission, reachesEverySite));
  }
  items.push(...describeOverrides(manifest));

  const optional = [
    ...new Set([...strings(manifest.optional_permissions), ...strings(manifest.optional_host_permissions)]),
  ];
  const optionalItems = optional
    .filter((value) => !isHostPattern(value))
    .map((permission) => describePermission(permission, reachesEverySite));
  const optionalHosts = optional.filter(isHostPattern).map(hostOf);
  if (optionalHosts.includes("*") && !reachesEverySite) {
    optionalItems.unshift({
      level: "high",
      title: "Read and change every page you open",
      detail: null,
      source: "optional site access",
    });
  } else if (optionalHosts.length > 0 && !reachesEverySite) {
    const names = [...new Set(optionalHosts.filter((host): host is string => host !== null).map(tidyHost))];
    optionalItems.unshift({
      level: "medium",
      title: `Read and change pages on ${names.length === 1 ? names[0] : `${names.length} more sites`}`,
      detail: null,
      source: "optional site access",
    });
  }

  const sorted = sortByLevel(items);
  return {
    level: sorted[0]?.level ?? "low",
    headline: writeHeadline(sorted, required),
    items: sorted,
    optional: sortByLevel(optionalItems),
    sites,
    reachesEverySite,
  };
}

/** Everything the manifest asks for up front, used to compare one version with the next. */
export function listPermissions(manifest: Manifest): string[] {
  return [
    ...new Set([
      ...strings(manifest.permissions),
      ...strings(manifest.host_permissions),
      ...contentScriptMatches(manifest.content_scripts),
    ]),
  ].sort();
}

/** The human name for a permission or a host pattern. */
export function permissionTitle(permission: string): string {
  if (isHostPattern(permission)) {
    const host = hostOf(permission);
    return host === "*" ? "Every website" : host === "file" ? "Local files" : tidyHost(host ?? permission);
  }
  return RULES[permission]?.title ?? permission;
}

function describePermission(permission: string, everySite: boolean): AccessItem {
  const rule = RULES[permission];
  if (!rule) {
    return {
      level: "medium",
      title: `Use the “${permission}” feature`,
      detail: "There's no plain description for this one yet. The browser's developer docs explain it.",
      source: permission,
    };
  }
  return {
    level: rule.highOnEverySite && everySite ? "high" : rule.level,
    title: rule.title,
    detail: rule.detail ?? null,
    source: permission,
  };
}

function describeOverrides(manifest: Manifest): AccessItem[] {
  const items: AccessItem[] = [];
  const pages = manifest.chrome_url_overrides ?? {};
  const settings = manifest.chrome_settings_overrides ?? {};
  if ("newtab" in pages) items.push(override("Replace your new tab page", "chrome_url_overrides"));
  if ("history" in pages) items.push(override("Replace your history page", "chrome_url_overrides"));
  if ("bookmarks" in pages) items.push(override("Replace your bookmarks page", "chrome_url_overrides"));
  if ("search_provider" in settings) {
    items.push(override("Change your search engine", "chrome_settings_overrides"));
  }
  if ("homepage" in settings) items.push(override("Change your home page", "chrome_settings_overrides"));
  if ("startup_pages" in settings) {
    items.push(override("Change the pages that open at startup", "chrome_settings_overrides"));
  }
  if (typeof manifest.devtools_page === "string") {
    items.push({
      level: "low",
      title: "Add a panel to the developer tools",
      detail: null,
      source: "devtools_page",
    });
  }
  return items;
}

function override(title: string, source: string): AccessItem {
  return { level: "medium", title, detail: null, source };
}

function writeHeadline(items: AccessItem[], permissions: string[]): string {
  const top = items[0];
  if (!top || top.level === "low") {
    return permissions.includes("activeTab")
      ? "Only acts on a page when you click it"
      : "Has no access to your pages or browsing";
  }
  return `Can ${top.title.charAt(0).toLowerCase()}${top.title.slice(1)}`;
}

function sortByLevel(items: AccessItem[]): AccessItem[] {
  return [...items].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

function siteSource(permissions: string[], hosts: string[], scripts: string[]): string {
  return [
    hosts.length > 0 && "host_permissions",
    permissions.some(isHostPattern) && "permissions",
    scripts.length > 0 && "content_scripts",
  ]
    .filter(Boolean)
    .join(", ");
}

function isHostPattern(value: string): boolean {
  return value === "<all_urls>" || /^[a-z*][a-z*+.-]*:\/\//i.test(value);
}

/** The host part of a match pattern: "*" for every site, "file" for local files. */
function hostOf(pattern: string): string | null {
  if (pattern === "<all_urls>") return "*";
  const match = /^([a-z*][a-z*+.-]*):\/\/([^/]*)/i.exec(pattern);
  if (!match) return null;
  if (match[1] === "file") return "file";
  return match[2] || null;
}

function tidyHost(host: string): string {
  return host
    .replace(/^\*\./, "")
    .replace(/^www\./, "")
    .replace(/:(\*|\d+)$/, "");
}

function contentScriptMatches(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((script: unknown) =>
    script && typeof script === "object" && "matches" in script ? strings(script.matches) : [],
  );
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}
