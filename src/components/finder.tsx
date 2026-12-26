"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { Knob } from "@/components/knob";
import { extensionPath, parseInput, STORE_INFO, type ParsedInput } from "@/lib/stores";

type Props = { initialValue?: string; compact?: boolean };

/** The one input on the site. It takes a store link, an ID or a name and works out which it is. */
export function Finder({ initialValue = "", compact = false }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [value, setValue] = useState(initialValue);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const parsed = parseInput(value);
  const isSearch = parsed.kind === "search";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (parsed.kind === "empty") {
      input.current?.focus();
      return;
    }
    if (parsed.kind === "unsupported") {
      setProblem(parsed.message);
      return;
    }
    startTransition(() => {
      router.push(
        parsed.kind === "extension"
          ? extensionPath(parsed.store, parsed.id)
          : `/search?q=${encodeURIComponent(value.trim())}`,
      );
    });
  }

  const label = isPending ? (isSearch ? "Searching…" : "Opening…") : isSearch ? "Search" : "Get files";
  const message = problem ?? (compact ? null : hint(parsed));

  return (
    // Without JavaScript this is a plain GET form, and the search page does the same sorting.
    <form action="/search" method="get" role="search" onSubmit={submit} className="w-full">
      <div className={`flex gap-1 ${compact ? "h-12" : "h-16 sm:h-[68px]"}`}>
        <div
          className={`flex min-w-0 flex-1 rounded-l-[14px] rounded-r-[3px] bg-white has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-0 has-[input:focus-visible]:outline-cobalt`}
        >
          <input
            ref={input}
            name="q"
            type="text"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setProblem(null);
            }}
            aria-label="Store link, extension ID or name"
            aria-describedby={message ? hintId : undefined}
            aria-invalid={problem ? true : undefined}
            placeholder="Link, ID or name"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            className={`min-w-0 flex-1 rounded-l-[14px] bg-transparent text-ink outline-none placeholder:text-ink-soft ${
              compact ? "pr-7 pl-4 text-base" : "pr-8 pl-4 text-base sm:pr-9 sm:pl-5 sm:text-lg"
            }`}
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className={`group relative z-10 shrink-0 rounded-l-[3px] rounded-r-[14px] bg-cobalt font-semibold text-white transition-colors hover:bg-cobalt-deep disabled:cursor-progress ${
            compact ? "min-w-26 px-4 text-base" : "min-w-28 px-4 text-base sm:min-w-38 sm:px-7 sm:text-lg"
          }`}
        >
          <Knob
            side="left"
            scale={compact ? 70 : 100}
            className="fill-cobalt stroke-mint transition-colors group-hover:fill-cobalt-deep"
          />
          {label}
        </button>
      </div>
      {message && (
        <p
          id={hintId}
          role={problem ? "alert" : undefined}
          className={`mt-3 text-[15px] leading-snug ${problem ? "font-medium text-high" : "text-ink-soft"}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}

function hint(parsed: ParsedInput): string {
  switch (parsed.kind) {
    case "extension":
      return `Found a ${STORE_INFO[parsed.store].label} link.`;
    case "bare-id":
      return "That's a Chrome or Edge extension ID.";
    case "search":
      return "Not a link, so this searches the stores by name.";
    default:
      return "Works with the Chrome Web Store, Edge Add-ons and Firefox Add-ons.";
  }
}
