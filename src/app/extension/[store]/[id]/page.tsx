import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DownloadPair } from "@/components/download-pair";
import { ExtensionIcon } from "@/components/extension-icon";
import { PackageReportView } from "@/components/package-report";
import { ProblemNotice } from "@/components/problem-notice";
import { PageShell } from "@/components/page-shell";
import { formatDate, formatNumber } from "@/lib/format";
import type { Listing } from "@/lib/listing";
import { describeProblem, isProblemCode, type ProblemCode } from "@/lib/problems";
import { extensionPath, STORE_INFO, storeName, storePageUrl } from "@/lib/stores";
import { getListing, listingFromPackage } from "@/server/listings";
import { siteOrigin } from "@/server/origin";
import { getPackage } from "@/server/packages";
import { toProblemCode } from "@/server/problem";
import { readTarget, type Target } from "@/server/target";

type Props = {
  params: Promise<{ store: string; id: string }>;
  searchParams: Promise<{ v?: string | string[]; problem?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const query = await searchParams;
  const target = readTarget(await params, [query.v].flat()[0]);
  const listing = target && (await getListing(target.store, target.id).catch(() => null));
  if (!target || !listing) return { title: "Extension not available", robots: { index: false } };

  const original = STORE_INFO[target.store].packageType.toUpperCase();
  const version = target.version ?? listing.version;
  const title = `Download ${listing.name}${version ? ` ${version}` : ""} as ${original} or ZIP`;
  const description = `Get ${listing.name} for ${STORE_INFO[target.store].browser} as a file, read its source, and see what it can access before you install it.`;
  const url = `${await siteOrigin()}${extensionPath(target.store, listing.id)}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

export default async function ExtensionPage({ params, searchParams }: Props) {
  const query = await searchParams;
  const target = readTarget(await params, [query.v].flat()[0]);
  if (!target) notFound();
  const found = await findListing(target);
  if ("problem" in found) return <Unavailable target={target} code={found.problem} />;

  const { listing } = found;
  const { store, id, version } = target;
  // Firefox add-ons also answer to an email-style ID. Keep one address per add-on.
  if (listing.id !== id) redirect(extensionPath(store, listing.id, version));

  const problem = [query.problem].flat()[0];
  const isOlder = version !== null && version !== listing.version;

  return (
    <PageShell
      intro={
        <div className="wrap grid grid-cols-1 items-end gap-x-14 gap-y-8 pt-6 pb-12 lg:grid-cols-[1fr_auto] lg:pt-10">
          <div className="min-w-0">
            <div className="flex items-start gap-5">
              <span className="grid size-[76px] shrink-0 place-items-center rounded-[14px] bg-white">
                <ExtensionIcon src={listing.iconUrl} name={listing.name} size={52} />
              </span>
              <div className="min-w-0">
                <h1 className="text-3xl leading-tight font-bold break-words sm:text-[44px] sm:leading-[1.08]">
                  {listing.name}
                </h1>
                <p className="mt-2 text-ink-soft">
                  {listing.developer ? `By ${listing.developer}, on ` : "On "}
                  <a href={storePageUrl(store, id)} className="link" rel="noreferrer">
                    {storeName(store)}
                  </a>
                </p>
              </div>
            </div>
            {listing.summary && (
              <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">{listing.summary}</p>
            )}
            <Facts listing={listing} version={version} />
          </div>
          <div className="w-full lg:w-[480px]">
            <DownloadPair store={store} id={id} name={listing.name} version={version} />
            <p className="mt-3 text-[15px]">
              <Link href="/install" className="link">
                How to install the file
              </Link>
            </p>
          </div>
        </div>
      }
    >
      <div className="wrap pt-12 pb-24">
        {isProblemCode(problem) && (
          <div className="mb-10">
            <ProblemNotice code={problem} store={store} />
          </div>
        )}
        {isOlder && (
          <p className="mb-10 rounded-[14px] bg-medium-pale px-5 py-4 text-medium">
            You&apos;re looking at version {version}. The latest is {listing.version}.{" "}
            <Link href={extensionPath(store, id)} className="font-semibold underline underline-offset-4">
              Go to the latest
            </Link>
          </p>
        )}
        <Suspense key={version} fallback={<ReportLoading owner={STORE_INFO[store].owner} />}>
          <PackageReportView {...target} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function findListing(target: Target): Promise<{ listing: Listing } | { problem: ProblemCode }> {
  let listingProblem: ProblemCode;
  try {
    return { listing: await getListing(target.store, target.id) };
  } catch (error) {
    listingProblem = toProblemCode(error);
  }
  // The store page can fail while the file is still served, so build the page from the file instead.
  try {
    return { listing: listingFromPackage(await getPackage(target.store, target.id, target.version)) };
  } catch (error) {
    const packageProblem = toProblemCode(error);
    return { problem: packageProblem === "network" ? listingProblem : packageProblem };
  }
}

function Facts({ listing, version }: { listing: Listing; version: string | null }) {
  const facts: [term: string, value: string | null][] = [
    ["Version", version ?? listing.version],
    ["Updated", version === null && listing.updatedAt ? formatDate(listing.updatedAt) : null],
    ["Users", listing.users ? formatNumber(listing.users) : null],
    [
      "Rating",
      listing.rating && listing.ratingCount
        ? `${listing.rating.toFixed(1)} from ${formatNumber(listing.ratingCount)}`
        : null,
    ],
  ];
  return (
    <dl className="mt-6 flex flex-wrap gap-x-9 gap-y-4">
      {facts.map(([term, value]) =>
        value ? (
          <div key={term}>
            <dt className="text-sm text-ink-soft">{term}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function Unavailable({ target, code }: { target: Target; code: ProblemCode }) {
  const { store, id } = target;
  const { title, detail } = describeProblem(code, store);
  return (
    <PageShell
      intro={
        <div className="wrap pt-6 pb-12">
          <h1 className="max-w-[20em] text-3xl font-bold sm:text-[44px] sm:leading-[1.08]">{title}</h1>
          <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">{detail}</p>
        </div>
      }
    >
      <div className="wrap py-12">
        <p className="max-w-[60ch] text-lg leading-relaxed">
          Know its name? Type it in the box above to look for it in all three stores.
        </p>
        <p className="mt-8 text-ink-soft">The ID you asked for</p>
        <p className="mt-1 font-mono break-all">{id}</p>
        <p className="mt-6">
          <a href={storePageUrl(store, id)} className="link" rel="noreferrer">
            Check its page on {storeName(store)}
          </a>
        </p>
      </div>
    </PageShell>
  );
}

function ReportLoading({ owner }: { owner: string }) {
  return (
    <div role="status">
      <p className="text-lg font-medium">Getting the package from {owner} and reading it…</p>
      <p className="mt-1 text-ink-soft">
        Large extensions take a few seconds. The downloads above already work.
      </p>
      <div aria-hidden="true" className="mt-10 grid animate-pulse gap-x-16 gap-y-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div className="h-8 w-56 rounded bg-mint" />
          <div className="h-5 w-4/5 rounded bg-mint-pale" />
          <div className="h-5 w-3/5 rounded bg-mint-pale" />
          <div className="h-5 w-2/3 rounded bg-mint-pale" />
          <div className="h-5 w-1/2 rounded bg-mint-pale" />
        </div>
        <div className="space-y-5">
          <div className="h-8 w-32 rounded bg-mint" />
          <div className="h-20 rounded-[14px] bg-mint-pale" />
          <div className="h-5 rounded bg-mint-pale" />
          <div className="h-5 rounded bg-mint-pale" />
        </div>
      </div>
    </div>
  );
}
