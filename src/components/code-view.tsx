"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/components/code-tools";
import { CopyButton } from "@/components/copy-button";
import type { PackageFile } from "@/lib/files";
import { formatBytes } from "@/lib/format";

export type Spot = { index: number; length: number };

type Props = {
  file: PackageFile;
  /** A search match to show, or null to read from the top. */
  spot: Spot | null;
  imageUrl: string;
};

const LANGUAGES: Record<string, Language> = {
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  json: "json",
  css: "css",
  html: "xml",
  htm: "xml",
  svg: "xml",
  xml: "xml",
};
/** Above this, formatting takes long enough to notice, so it waits for a click. */
const AUTO_FORMAT_LIMIT = 300_000;

export function CodeView({ file, spot, imageUrl }: Props) {
  const isText = file.kind === "text";
  const language = LANGUAGES[file.path.split(".").pop()?.toLowerCase() ?? ""] ?? null;
  const [wantsFormat, setWantsFormat] = useState(
    () => isText && language !== null && file.text.length < AUTO_FORMAT_LIMIT && looksMinified(file.text),
  );
  // A match points at a place in the original text, so it is always shown unformatted.
  const format = wantsFormat && spot === null;
  const canFormat = isText && language !== null && !file.truncated && spot === null;

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5">
        <p className="min-w-0 flex-1 font-mono text-sm font-medium break-all">{file.path}</p>
        <p className="text-sm text-ink-soft tabular-nums">{formatBytes(file.size)}</p>
        {canFormat && (
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={wantsFormat}
              onChange={(event) => setWantsFormat(event.target.checked)}
              className="size-4 accent-cobalt"
            />
            Tidy up
          </label>
        )}
        {isText && <CopyButton text={file.text} />}
      </div>
      {file.kind === "text" ? (
        <TextFile file={file} language={language} format={format} spot={spot} />
      ) : file.kind === "image" ? (
        <div className="grid flex-1 place-items-center overflow-auto bg-mint-pale p-8">
          {/* eslint-disable-next-line @next/next/no-img-element -- shown at its real size, straight from the package */}
          <img src={imageUrl} alt={`Preview of ${file.path}`} className="max-h-full max-w-full" />
        </div>
      ) : (
        <p className="p-6 text-ink-soft">This is a binary file, so there is no text to show.</p>
      )}
    </div>
  );
}

type TextProps = {
  file: Extract<PackageFile, { kind: "text" }>;
  language: Language | null;
  format: boolean;
  spot: Spot | null;
};

function TextFile({ file, language, format, spot }: TextProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLElement>(null);
  const key = `${file.path}:${format}`;
  const [prepared, setPrepared] = useState<{ key: string; text: string; html: string | null } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void import("@/components/code-tools").then(({ prepareCode }) => {
      if (isCurrent) setPrepared({ key, ...prepareCode(file.text, language, format) });
    });
    return () => {
      isCurrent = false;
    };
  }, [file.text, format, key, language]);

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    // Scrolls inside the viewer only. scrollIntoView would move the whole page as well.
    const target = mark.current;
    box.scrollTo({
      top: target ? target.offsetTop - box.clientHeight / 2 : 0,
      left: target ? Math.max(0, target.offsetLeft - box.clientWidth / 2) : 0,
    });
  }, [file.path, spot]);

  const ready = prepared?.key === key ? prepared : { text: file.text, html: null };
  const text = spot ? file.text : ready.text;
  const lineCount = text.split("\n").length;

  return (
    <>
      {file.truncated && (
        <p className="border-b border-line bg-medium-pale px-4 py-2 text-sm text-medium">
          This file is very long. Only the first part is shown; download the ZIP for the rest.
        </p>
      )}
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label={`Contents of ${file.path}`}
        className="relative flex flex-1 overflow-auto bg-white font-mono text-[13px] leading-[1.65]"
      >
        <pre
          aria-hidden="true"
          className="sticky left-0 z-10 h-max min-h-full border-r border-line bg-mint-pale px-3 py-3 text-right text-ink-soft select-none"
        >
          {Array.from({ length: lineCount }, (_, line) => line + 1).join("\n")}
        </pre>
        {spot ? (
          <pre className="px-4 py-3">
            {text.slice(0, spot.index)}
            <mark ref={mark} className="rounded-sm bg-[#ffd75e] text-ink outline-2 outline-[#ffd75e]">
              {text.slice(spot.index, spot.index + spot.length)}
            </mark>
            {text.slice(spot.index + spot.length)}
          </pre>
        ) : ready.html !== null ? (
          <pre className="px-4 py-3" dangerouslySetInnerHTML={{ __html: ready.html }} />
        ) : (
          <pre className="px-4 py-3">{text}</pre>
        )}
      </div>
    </>
  );
}

/** Minified files squeeze everything into a few very long lines. */
function looksMinified(text: string): boolean {
  return text.length > 500 && text.length / text.split("\n").length > 200;
}
