import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LEVEL_STYLE } from "@/components/access-list";
import { DownloadLink } from "@/components/downloads";
import { ExtensionIcon } from "@/components/extension-icon";
import { ProblemNotice } from "@/components/problem-notice";
import { PageShell } from "@/components/page-shell";
import { formatCompact } from "@/lib/format";
import type { SearchResult } from "@/lib/listing";
import type { ProblemCode } from "@/lib/problems";
import {
  downloadPath,
  extensionPath,
  isStore,
  parseInput,
  STORE_INFO,
  storeName,
  STORES,
  type Store,
} from "@/lib/stores";
import { isAllowed } from "@/server/limits";
import { findStoreForId, searchStore } from "@/server/listings";
import { toProblemCode } from "@/server/problem";

export const metadata: Metadata = { title: "Search extensions", robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string | string[]; store?: string | string[] }> };

export default async function SearchPage({ searchParams }: Props) {
  const query = await searchParams;
  const text = String([query.q].flat()[0] ?? "").trim();
  const wantedStore = String([query.store].flat()[0] ?? "");
  const store: Store = isStore(wantedStore) ? wantedStore : "chrome";

  // The form posts everything here when JavaScript is off, links and IDs included.
  const parsed = parseInput(text);
  if (parsed.kind === "extension") redirect(extensionPath(parsed.store, parsed.id));
  if (parsed.kind === "bare-id") redirect(extensionPath(await findStoreForId(parsed.id), parsed.id));

  return (
    <PageShell
      query={text}
      intro={
        <div className="wrap pt-6 pb-8">
          <h1 className="text-3xl font-bold break-words sm:text-[40px]">
            {parsed.kind === "search" ? `Results for “${parsed.query}”` : "Search for an extension"}
          </h1>
          {parsed.kind === "search" && (
            <nav
              aria-label="Stores"
              className="mt-6 flex max-w-xl gap-1 text-[15px] font-semibold sm:text-base"
            >
              {STORES.map((option) => (
                <Link
                  key={option}
                  href={`/search?${new URLSearchParams({ q: parsed.query, store: option })}`}
                  aria-current={option === store ? "page" : undefined}
                  className={`flex-1 rounded-[3px] px-3 py-3 text-center transition-colors first:rounded-l-[14px] last:rounded-r-[14px] ${
                    option === store ? "bg-ink text-white" : "bg-white hover:bg-mint-pale"
                  }`}
                >
                  {STORE_INFO[option].browser}
                </Link>
              ))}
            </nav>
          )}
        </div>
      }
    >
      <div className="wrap py-10">
        {parsed.kind === "search" ? (
          <Suspense key={`${store}:${parsed.query}`} fallback={<Loading store={store} />}>
            <Results store={store} query={parsed.query} />
          </Suspense>
        ) : (
          <p className="max-w-[60ch] text-lg leading-relaxed">
            {parsed.kind === "unsupported"
              ? parsed.message
              : "Type a name in the box above, or paste a link to an extension's store page."}
          </p>
        )}
      </div>
    </PageShell>
  );
}

async function loadResults(
  store: Store,
  query: string,
): Promise<{ results: SearchResult[] } | { problem: ProblemCode }> {
  if (!isAllowed("search", await headers())) return { problem: "rate-limited" };
  try {
    return { results: await searchStore(store, query) };
  } catch (error) {
    return { problem: toProblemCode(error) };
  }
}

async function Results({ store, query }: { store: Store; query: string }) {
  const found = await loadResults(store, query);
  if ("problem" in found) return <ProblemNotice code={found.problem} store={store} />;
  if (found.results.length === 0) {
    return (
      <p className="max-w-[60ch] text-lg leading-relaxed">
        Nothing in {storeName(store)} matches “{query}”. Check the spelling, or try one of the other stores.
      </p>
    );
  }
  const original = STORE_INFO[store].packageType;
  return (
    <ul className="divide-y divide-line">
      {found.results.map((item) => (
        <li
          key={item.id}
          className="grid grid-cols-[48px_1fr] gap-x-5 gap-y-3 py-6 first:pt-0 md:grid-cols-[48px_1fr_auto]"
        >
          <ExtensionIcon src={item.iconUrl} name={item.name} size={48} />
          <div className="min-w-0">
            <h2 className="text-xl leading-snug font-semibold">
              <Link
                href={extensionPath(store, item.id)}
                prefetch={false}
                className="underline-offset-4 hover:underline"
              >
                {item.name}
              </Link>
            </h2>
            {item.summary && <p className="mt-1 line-clamp-2 max-w-[70ch] leading-relaxed">{item.summary}</p>}
            <p className="mt-2 text-[15px] text-ink-soft">{describeAudience(item)}</p>
            {item.access && (
              <p className="mt-3">
                <span
                  className={`inline-block rounded-md px-2 py-0.5 text-[15px] font-medium ${LEVEL_STYLE[item.access.level]}`}
                >
                  {item.access.headline}
                </span>
              </p>
            )}
          </div>
          <p className="col-start-2 flex gap-5 md:col-start-3 md:pt-1">
            <DownloadLink
              href={downloadPath(store, item.id, "original")}
              label={`${item.name} as ${original.toUpperCase()}`}
              className="link"
            >
              {original.toUpperCase()}
              <span className="sr-only"> of {item.name}</span>
            </DownloadLink>
            <DownloadLink
              href={downloadPath(store, item.id, "zip")}
              label={`${item.name} as ZIP`}
              className="link"
            >
              ZIP<span className="sr-only"> of {item.name}</span>
            </DownloadLink>
          </p>
        </li>
      ))}
    </ul>
  );
}

function describeAudience({ developer, users, rating, ratingCount }: SearchResult): string {
  const parts = [
    developer && `By ${developer}`,
    users && `${formatCompact(users)} users`,
    rating && ratingCount && `${rating.toFixed(1)} out of 5 from ${formatCompact(ratingCount)} ratings`,
  ].filter((part): part is string => Boolean(part));
  return parts.join(", ") || "No users or ratings listed yet";
}

function Loading({ store }: { store: Store }) {
  return (
    <div role="status">
      <p className="text-ink-soft">Searching {storeName(store)}…</p>
      <ul aria-hidden="true" className="mt-6 animate-pulse space-y-10">
        {[70, 55, 62, 48].map((width) => (
          <li key={width} className="grid grid-cols-[48px_1fr] gap-5">
            <span className="size-12 rounded-lg bg-mint" />
            <span className="space-y-3">
              <span className="block h-5 rounded bg-mint" style={{ width: `${width / 2}%` }} />
              <span className="block h-4 rounded bg-mint-pale" style={{ width: `${width}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
