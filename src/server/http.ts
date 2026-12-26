import { StoreProblem } from "@/server/problem";

/**
 * All outgoing requests go through here. Only the stores and their download servers are reachable,
 * so a pasted link can never make this server fetch something else.
 */
const ALLOWED_HOSTS = new Set([
  "clients2.google.com",
  "chromewebstore.google.com",
  "edge.microsoft.com",
  "microsoftedge.microsoft.com",
  "addons.mozilla.org",
]);
const ALLOWED_SUFFIXES = [".googleusercontent.com", ".dl.delivery.mp.microsoft.com", ".cdn.mozilla.net"];

const USER_AGENT = "Mozilla/5.0 (compatible; Pluck/1.0; extension downloader)";
const HEADER_TIMEOUT = 20_000;
const IDLE_TIMEOUT = 20_000;
const MAX_REDIRECTS = 5;
const MAX_RESUMES = 4;

function assertAllowed(url: URL) {
  const allowed =
    ALLOWED_HOSTS.has(url.hostname) || ALLOWED_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix));
  if (!allowed) {
    console.warn(`Blocked a request to ${url.hostname}`);
    throw new StoreProblem("network");
  }
}

type Opened = { response: Response; url: string; abort: () => void };

/** Follows redirects by hand so that every hop is checked against the allow list. */
async function request(startUrl: string, headers: Record<string, string>): Promise<Opened> {
  let url = new URL(startUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertAllowed(url);
    // The signal does more than time out. Without one, Next.js shares each response between callers,
    // and a shared body can't be cancelled and is held in memory twice.
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, HEADER_TIMEOUT);
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, ...headers },
        redirect: "manual",
        cache: "no-store",
        signal: controller.signal,
      });
    } catch {
      throw new StoreProblem("network");
    } finally {
      clearTimeout(timer);
    }

    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) {
      return { response, url: url.toString(), abort };
    }
    abort();
    url = new URL(location, url);
  }
  throw new StoreProblem("network");
}

function assertUsable({ response, abort }: Opened) {
  const { status } = response;
  if (status === 200 || status === 206) return;
  abort();
  if (status === 404 || status === 410) throw new StoreProblem("not-found");
  if (status === 204 || status === 401 || status === 403 || status === 451)
    throw new StoreProblem("not-served");
  if (status === 429 || status === 503) throw new StoreProblem("busy");
  throw new StoreProblem("network");
}

export async function fetchText(url: string): Promise<string> {
  const opened = await request(url, { Accept: "text/html,application/json;q=0.9" });
  assertUsable(opened);
  try {
    return await withTimeout(opened.response.text(), IDLE_TIMEOUT);
  } catch {
    opened.abort();
    throw new StoreProblem("network");
  }
}

export async function fetchJson(url: string): Promise<unknown> {
  const text = await fetchText(url);
  try {
    return JSON.parse(text);
  } catch {
    throw new StoreProblem("network");
  }
}

export type PackageDownload = {
  /** Size of the file, when the store says. */
  total: number | null;
  chunks: AsyncGenerator<Uint8Array, void, void>;
  cancel: () => void;
};

/**
 * Opens a package download. Store CDNs sometimes drop a connection halfway through, so a short read
 * is picked up from where it stopped instead of handing over a broken file.
 */
export async function openDownload(startUrl: string): Promise<PackageDownload> {
  // Without "identity" a compressed response would make the length header useless for spotting short reads.
  const headers = { "Accept-Encoding": "identity" };
  let current = await request(startUrl, headers);
  assertUsable(current);

  const fileUrl = current.url;
  const length = Number(current.response.headers.get("content-length"));
  const total = Number.isFinite(length) && length > 0 ? length : null;

  async function* read(): AsyncGenerator<Uint8Array, void, void> {
    let offset = 0;
    for (let resumes = 0; ; resumes++) {
      try {
        for await (const chunk of readBody(current.response)) {
          offset += chunk.byteLength;
          yield chunk;
        }
      } catch {
        if (total === null) throw new StoreProblem("network");
      }
      if (total === null || offset >= total) return;
      if (resumes === MAX_RESUMES) throw new StoreProblem("network");

      current.abort();
      current = await request(fileUrl, { ...headers, Range: `bytes=${offset}-` });
      if (current.response.status !== 206) {
        current.abort();
        throw new StoreProblem("network");
      }
    }
  }

  return { total, chunks: read(), cancel: () => current.abort() };
}

async function* readBody(response: Response): AsyncGenerator<Uint8Array, void, void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  try {
    while (true) {
      const { done, value } = await withTimeout(reader.read(), IDLE_TIMEOUT);
      if (done) return;
      yield value;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

async function withTimeout<T>(work: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), milliseconds);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
