"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useDownloads } from "@/components/downloads";
import { ExtensionIcon } from "@/components/extension-icon";
import { BULK_LIMIT } from "@/lib/bulk";
import { plural } from "@/lib/format";
import type { Listing } from "@/lib/listing";
import { extensionPath, STORE_INFO } from "@/lib/stores";

type Row =
  | { input: string; state: "checking" }
  | { input: string; state: "ready"; listing: Listing }
  | { input: string; state: "failed"; message: string };

const PARALLEL = 4;

export function BulkTool() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const startDownload = useDownloads();

  const isChecking = rows.some((row) => row.state === "checking");
  const ready = uniqueListings(rows);

  async function check(event: FormEvent) {
    event.preventDefault();
    const lines = [
      ...new Set(
        text
          .split(/[\n,]+/)
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ];
    if (lines.length === 0) {
      setNote("Paste at least one link or ID first.");
      return;
    }
    const wanted = lines.slice(0, BULK_LIMIT);
    setNote(lines.length > BULK_LIMIT ? `Only the first ${BULK_LIMIT} lines were used.` : null);
    setRows(wanted.map((input) => ({ input, state: "checking" })));

    // The workers share one iterator, so each line is taken once.
    const queue = wanted.entries();
    const work = async () => {
      for (const [index, input] of queue) {
        const result = await lookUp(input);
        setRows((current) => current.map((row, position) => (position === index ? result : row)));
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
  }

  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-2">
      <form onSubmit={check}>
        <label htmlFor="bulk-links" className="text-xl font-bold">
          Links or IDs
        </label>
        <p className="mt-1 text-ink-soft">One per line, up to {BULK_LIMIT}. You can mix stores.</p>
        <textarea
          id="bulk-links"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          spellCheck={false}
          autoCapitalize="none"
          placeholder={
            "https://chromewebstore.google.com/detail/…\nhttps://addons.mozilla.org/firefox/addon/…\neimadpbcbfnmbkopoojfekhnkhdbieeh"
          }
          className="mt-4 block w-full rounded-[14px] border border-ink bg-white px-4 py-3 font-mono text-base leading-relaxed placeholder:text-ink-soft/80 sm:text-sm sm:leading-relaxed"
        />
        <button
          type="submit"
          disabled={isChecking}
          className="mt-4 rounded-[14px] bg-ink px-6 py-3.5 text-lg font-semibold text-white transition-colors hover:bg-[#1d3d37] disabled:cursor-progress disabled:opacity-70"
        >
          {isChecking ? "Checking…" : "Check the list"}
        </button>
        {note && (
          <p role="alert" className="mt-3 text-medium">
            {note}
          </p>
        )}
      </form>

      <div>
        <h2 className="text-xl font-bold">Your list</h2>
        {rows.length === 0 ? (
          <p className="mt-1 max-w-[50ch] text-ink-soft">
            Each extension shows up here once it&apos;s been found, so you can see what you&apos;ll get before
            downloading.
          </p>
        ) : (
          <>
            <ul className="mt-4 divide-y divide-line border-y border-line" aria-live="polite">
              {rows.map((row, index) => (
                <li key={row.input} className="flex items-center gap-4 py-3">
                  <RowContent row={row} isRepeat={isRepeat(rows, index)} />
                </li>
              ))}
            </ul>
            {/* A plain form post, so the browser shows its own download progress. */}
            <form
              method="post"
              action="/api/bulk"
              onSubmit={(event) =>
                startDownload(event, {
                  url: "/api/bulk",
                  label: plural(ready.length, "extension"),
                  form: new FormData(event.currentTarget),
                })
              }
              className="mt-6"
            >
              {ready.map(({ store, id }) => (
                <input key={`${store}/${id}`} type="hidden" name="item" value={`${store}/${id}`} />
              ))}
              <fieldset>
                <legend className="font-semibold">Save each one as</legend>
                <div className="mt-2 flex flex-wrap gap-x-7 gap-y-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="format"
                      value="original"
                      defaultChecked
                      className="size-4 accent-cobalt"
                    />
                    Original CRX or XPI
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="format" value="zip" className="size-4 accent-cobalt" />
                    ZIP
                  </label>
                </div>
              </fieldset>
              <button
                type="submit"
                disabled={isChecking || ready.length === 0}
                className="mt-5 rounded-[14px] bg-cobalt px-6 py-3.5 text-lg font-semibold text-white transition-colors hover:bg-cobalt-deep disabled:cursor-not-allowed disabled:bg-ink-soft"
              >
                {ready.length > 0 ? `Download ${plural(ready.length, "extension")}` : "Download"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function RowContent({ row, isRepeat }: { row: Row; isRepeat: boolean }) {
  if (row.state === "ready") {
    const { listing } = row;
    return (
      <>
        <ExtensionIcon src={listing.iconUrl} name={listing.name} size={36} />
        <div className="min-w-0">
          <Link
            href={extensionPath(listing.store, listing.id)}
            prefetch={false}
            className="block truncate font-semibold underline-offset-4 hover:underline"
          >
            {listing.name}
          </Link>
          <p className="text-sm text-ink-soft">
            {isRepeat
              ? "Already in the list, so it's only added once"
              : `${STORE_INFO[listing.store].label}${listing.version ? `, version ${listing.version}` : ""}`}
          </p>
        </div>
      </>
    );
  }
  return (
    <div className="min-w-0">
      <p className="truncate font-mono text-sm">{row.input}</p>
      <p className={`mt-0.5 text-sm ${row.state === "failed" ? "text-high" : "text-ink-soft"}`}>
        {row.state === "failed" ? row.message : "Looking it up…"}
      </p>
    </div>
  );
}

async function lookUp(input: string): Promise<Row> {
  try {
    const response = await fetch(`/api/lookup?q=${encodeURIComponent(input)}`);
    const body = await response.json();
    return response.ok
      ? { input, state: "ready", listing: body.listing as Listing }
      : { input, state: "failed", message: String(body.error) };
  } catch {
    return { input, state: "failed", message: "Couldn't check this one. Try again." };
  }
}

/** A link and an ID can point to the same extension. */
function isRepeat(rows: Row[], index: number): boolean {
  const row = rows[index];
  return (
    row.state === "ready" &&
    rows
      .slice(0, index)
      .some(
        (earlier) =>
          earlier.state === "ready" &&
          earlier.listing.store === row.listing.store &&
          earlier.listing.id === row.listing.id,
      )
  );
}

function uniqueListings(rows: Row[]): Listing[] {
  return rows.flatMap((row, index) => (row.state === "ready" && !isRepeat(rows, index) ? [row.listing] : []));
}
