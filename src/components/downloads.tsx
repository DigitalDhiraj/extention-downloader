"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { CopyButton } from "@/components/copy-button";
import { SITE } from "@/lib/site";

/**
 * In its own tab, a download is a plain link and the browser does the rest.
 *
 * Inside another page's frame, such as a hosting preview, the browser may be told to block
 * downloads. It does so without any message, so the button would look broken. There, the file is
 * fetched here and saved from a new tab, which isn't bound by the frame's rules.
 */

type FileRequest = {
  url: string;
  /** What is being downloaded, e.g. "Dark Reader as ZIP". */
  label: string;
  /** Sent as a form post instead of a plain request. */
  form?: FormData;
};

type Notice =
  | { kind: "started"; label: string; address: string | null }
  | { kind: "fetching"; label: string }
  | { kind: "ready" }
  | { kind: "blocked"; address: string | null }
  | { kind: "failed"; message: string };

type StartDownload = (event: SyntheticEvent, request: FileRequest) => void;

const DownloadContext = createContext<StartDownload | null>(null);

export function useDownloads(): StartDownload {
  const start = useContext(DownloadContext);
  if (!start) throw new Error("useDownloads needs a DownloadProvider above it");
  return start;
}

export function DownloadProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);

  const start = useCallback<StartDownload>((event, request) => {
    const address = request.form ? null : new URL(request.url, window.location.href).href;
    if (canSaveFiles()) {
      setNotice({ kind: "started", label: request.label, address });
      return;
    }
    // This can't wait for the file: browsers only allow a new tab while handling the click.
    const tab = window.open("", "_blank");
    if (!tab) {
      setNotice({ kind: "blocked", address });
      return;
    }
    event.preventDefault();
    setNotice({ kind: "fetching", label: request.label });
    void saveFromTab(tab, request, address).then(setNotice);
  }, []);

  useEffect(() => {
    if (notice?.kind !== "started") return;
    const timer = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <DownloadContext value={start}>
      {children}
      {notice && <NoticeBar notice={notice} onClose={() => setNotice(null)} />}
    </DownloadContext>
  );
}

type LinkProps = { href: string; label: string; className?: string; children: ReactNode };

/** Use this for every link to a file. Without JavaScript it is an ordinary link. */
export function DownloadLink({ href, label, className, children }: LinkProps) {
  const start = useDownloads();

  function click(event: MouseEvent) {
    // Leave "open in a new tab" clicks to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    start(event, { url: href, label });
  }

  return (
    <a href={href} className={className} onClick={click}>
      {children}
    </a>
  );
}

function NoticeBar({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const isProblem = notice.kind === "blocked" || notice.kind === "failed";
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 sm:p-6">
      <div
        role={isProblem ? "alert" : "status"}
        className="pointer-events-auto flex w-full max-w-xl items-start gap-4 rounded-[14px] bg-ink p-5 text-white shadow-[0_12px_40px_rgb(12_36_32/0.35)]"
      >
        <div className="min-w-0 flex-1 leading-relaxed">
          <NoticeText notice={notice} />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-m-1.5 grid size-9 shrink-0 place-items-center rounded-md hover:bg-white/10 focus-visible:outline-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-4 stroke-current"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <path d="M3 3 L13 13 M13 3 L3 13" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function NoticeText({ notice }: { notice: Notice }) {
  switch (notice.kind) {
    case "started":
      return (
        <>
          <p className="font-semibold">Downloading {notice.label}</p>
          <p className="mt-1 text-[15px] text-white/85">
            {notice.address
              ? "Nothing in your downloads? Copy the file's address and open it in a new tab."
              : "Nothing in your downloads? Open this site in its own browser tab and try again."}
          </p>
          {notice.address && (
            <CopyButton text={notice.address} label="Copy the address" className="mt-3 text-ink" />
          )}
        </>
      );
    case "fetching":
      return (
        <>
          <p className="font-semibold">Getting {notice.label}</p>
          <p className="mt-1 text-[15px] text-white/85">
            It will be saved from the new tab that just opened.
          </p>
        </>
      );
    case "ready":
      return (
        <>
          <p className="font-semibold">The new tab has your file</p>
          <p className="mt-1 text-[15px] text-white/85">
            This window isn&apos;t allowed to save files, so the new tab does it.
          </p>
        </>
      );
    case "blocked":
      return (
        <>
          <p className="font-semibold">This window isn&apos;t allowed to save files</p>
          <p className="mt-1 text-[15px] text-white/85">
            {notice.address
              ? "That's a rule of the page it's shown in. Paste this address into a new browser tab to get the file:"
              : "That's a rule of the page it's shown in. Open this address in a new browser tab and try again:"}
          </p>
          <Address value={notice.address ?? window.location.href} />
        </>
      );
    case "failed":
      return (
        <>
          <p className="font-semibold">The download didn&apos;t work</p>
          <p className="mt-1 text-[15px] text-white/85">{notice.message}</p>
        </>
      );
  }
}

/** Selectable as well, because a frame can also be barred from using the clipboard. */
function Address({ value }: { value: string }) {
  return (
    <div className="mt-3 flex gap-2">
      <input
        readOnly
        value={value}
        aria-label="Address"
        onFocus={(event) => event.target.select()}
        className="min-w-0 flex-1 rounded-md bg-white px-3 py-1.5 font-mono text-sm text-ink"
      />
      <CopyButton text={value} className="shrink-0 text-ink" />
    </div>
  );
}

async function saveFromTab(tab: Window, request: FileRequest, address: string | null): Promise<Notice> {
  showInTab(tab, "Getting your file…", "Large extensions take a few seconds.");
  try {
    const response = await fetch(request.url, request.form && { method: "POST", body: request.form });
    if (!response.ok) {
      const { error } = (await response.json()) as { error?: string };
      tab.close();
      return { kind: "failed", message: error ?? "The server couldn't send the file. Try again." };
    }
    const file = await response.blob();
    if (tab.closed) {
      return { kind: "failed", message: "The new tab was closed before the file was ready. Try again." };
    }
    offerInTab(tab, file, fileName(response));
    if (isSandboxed(tab)) {
      tab.close();
      return { kind: "blocked", address };
    }
    return { kind: "ready" };
  } catch (error) {
    console.error(error);
    tab.close();
    return { kind: "failed", message: "The connection dropped. Check your internet and try again." };
  }
}

/** Saves the file from the tab's own document, with a button in case the browser wants a click. */
function offerInTab(tab: Window, file: Blob, name: string) {
  const link = tab.document.createElement("a");
  link.href = (tab as Window & typeof globalThis).URL.createObjectURL(file);
  link.download = name;
  link.textContent = `Save ${name}`;
  link.style.cssText =
    "display:inline-block;margin-top:12px;padding:14px 22px;border-radius:14px;background:#2340e8;color:#fff;font-weight:600;text-decoration:none;overflow-wrap:anywhere";
  showInTab(tab, "Your file is ready", "It should save by itself. If it doesn't, press the button.", link);
  link.click();
}

function showInTab(tab: Window, title: string, text: string, action?: HTMLElement) {
  const { document: page } = tab;
  page.title = `${title} | ${SITE.name}`;
  page.body.style.cssText =
    "margin:0;min-height:100vh;box-sizing:border-box;display:grid;place-content:center;justify-items:center;padding:24px;background:#bdf0d6;color:#0c2420;font:18px/1.6 system-ui,sans-serif;text-align:center";
  const heading = page.createElement("h1");
  heading.textContent = title;
  heading.style.cssText = "margin:0 0 8px;font-size:32px;line-height:1.15";
  const paragraph = page.createElement("p");
  paragraph.textContent = text;
  paragraph.style.margin = "0";
  page.body.replaceChildren(heading, paragraph, ...(action ? [action] : []));
}

function fileName(response: Response): string {
  const header = response.headers.get("content-disposition") ?? "";
  return /filename="([^"]+)"/.exec(header)?.[1] ?? "extension.zip";
}

type NavigateEventLike = Event & { downloadRequest: string | null };

/**
 * Whether this page may save files. A blocked download leaves no trace, but an allowed one is
 * announced by the browser first and can be called off, so this tries one that never happens.
 */
function canSaveFiles(): boolean {
  const isFramed = window !== window.top;
  if (!isFramed && !window.opener) return true;
  const navigation = (window as { navigation?: EventTarget }).navigation;
  if (!navigation) return !isFramed;

  let isAllowed = false;
  const callOff = (event: Event) => {
    if ((event as NavigateEventLike).downloadRequest === null) return;
    isAllowed = true;
    event.preventDefault();
  };
  navigation.addEventListener("navigate", callOff);
  const link = document.createElement("a");
  link.href = "data:,";
  link.download = "check";
  link.click();
  navigation.removeEventListener("navigate", callOff);
  return isAllowed;
}

/**
 * Whether a tab opened from a restricted frame got the same restrictions. Sandboxed pages always
 * refuse this assignment. Call it last, because some browsers then cut off access to a free tab.
 */
function isSandboxed(tab: Window): boolean {
  const { domain } = tab.document;
  if (!domain) return false; // An anonymous frame. There's no way to tell.
  try {
    tab.document.domain = domain;
    return false;
  } catch {
    return true;
  }
}
