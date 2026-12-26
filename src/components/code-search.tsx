"use client";

import { useState, type FormEvent } from "react";
import type { CodeMatch, CodeSearch as Results } from "@/lib/files";
import { plural } from "@/lib/format";

type Props = {
  /** The search route for this package, without the query. */
  endpoint: string;
  onOpen: (match: CodeMatch) => void;
};

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "done"; query: string; results: Results };

const SUGGESTIONS = ["fetch(", "https://", "password"];

/** Searches the text of every source file in the package. */
export function CodeSearch({ endpoint, onOpen }: Props) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  async function search(text: string) {
    const wanted = text.trim();
    if (wanted.length < 2) {
      setState({ status: "failed", message: "Type at least two characters." });
      return;
    }
    setState({ status: "loading" });
    setOpenIndex(null);
    try {
      const response = await fetch(`${endpoint}&q=${encodeURIComponent(wanted)}`);
      const body = await response.json();
      setState(
        response.ok
          ? { status: "done", query: wanted, results: body as Results }
          : { status: "failed", message: String(body.error) },
      );
    } catch {
      setState({
        status: "failed",
        message: "The search didn't go through. Check your connection and try again.",
      });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void search(query);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form onSubmit={submit} className="flex gap-2 border-b border-line p-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search inside the files"
          placeholder="Text to find"
          autoCapitalize="none"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md border border-line bg-white px-3 py-1.5 text-base placeholder:text-ink-soft sm:text-sm"
        />
        <button
          type="submit"
          disabled={state.status === "loading"}
          className="rounded-md bg-ink px-3 text-sm font-semibold text-white disabled:opacity-70"
        >
          Find
        </button>
      </form>
      <div className="min-h-0 flex-1 overflow-auto p-2 text-sm" aria-live="polite">
        {state.status === "idle" && (
          <div className="p-2">
            <p className="text-ink-soft">Good places to start:</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(suggestion);
                      void search(suggestion);
                    }}
                    className="rounded-md bg-mint-pale px-2.5 py-1.5 font-mono text-[13px] hover:bg-mint"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {state.status === "loading" && <p className="p-2 text-ink-soft">Searching the files…</p>}
        {state.status === "failed" && <p className="p-2 text-high">{state.message}</p>}
        {state.status === "done" && (
          <>
            <p className="p-2 text-ink-soft">
              {state.results.matches.length === 0
                ? `Nothing in the source files contains “${state.query}”.`
                : state.results.complete
                  ? `${plural(state.results.matches.length, "match", "matches")}, up to 15 per file`
                  : `First ${plural(state.results.matches.length, "match", "matches")}. There may be more.`}
            </p>
            <ul>
              {state.results.matches.map((match, index) => (
                <li key={`${match.path}:${match.index}`}>
                  <button
                    type="button"
                    aria-current={index === openIndex ? "true" : undefined}
                    onClick={() => {
                      setOpenIndex(index);
                      onOpen(match);
                    }}
                    className={`block w-full rounded-md px-2 py-2 text-left ${
                      index === openIndex ? "bg-mint" : "hover:bg-mint-pale"
                    }`}
                  >
                    <span className="block truncate text-xs text-ink-soft">
                      {match.path}, line {match.line}
                    </span>
                    <span className="mt-0.5 block font-mono text-[12.5px] leading-snug break-all">
                      {match.before.slice(-24)}
                      <mark className="rounded-sm bg-[#ffd75e] text-ink">{match.match}</mark>
                      {match.after.slice(0, 40)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
