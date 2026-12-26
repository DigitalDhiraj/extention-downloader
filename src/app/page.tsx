import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccessList } from "@/components/access-list";
import { Finder } from "@/components/finder";
import { InstallSteps } from "@/components/install-steps";
import { PuzzleWall, type WallItem } from "@/components/puzzle-wall";
import { RecentTable } from "@/components/recent-table";
import { PageShell } from "@/components/page-shell";
import { EXAMPLE, PICKS } from "@/lib/picks";
import { SITE } from "@/lib/site";
import { extensionPath } from "@/lib/stores";
import { inspectPackage } from "@/server/inspect";
import { getListing } from "@/server/listings";
import { getPackage } from "@/server/packages";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <PageShell
      finder={false}
      intro={
        <div className="wrap grid grid-cols-1 items-center gap-x-14 gap-y-14 pt-8 pb-16 lg:grid-cols-[1.08fr_1fr] lg:pt-12 lg:pb-24">
          <div>
            <h1 className="text-[42px] leading-[1.02] font-bold sm:text-6xl">{SITE.title}</h1>
            <p className="mt-6 max-w-[34em] text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
              Paste a store link or search by name. You can read the source and see what an extension can
              access before you install it.
            </p>
            <div className="mt-8 max-w-2xl">
              <Finder />
            </div>
          </div>
          <Suspense fallback={<Wall items={PICKS.map((pick) => ({ ...pick, iconUrl: null }))} />}>
            <PopularWall />
          </Suspense>
        </div>
      }
    >
      <Suspense>
        <ExampleReport />
      </Suspense>
      <Suspense>
        <RecentTable />
      </Suspense>

      <section aria-labelledby="install" className="bg-mint-pale">
        <div className="wrap py-20">
          <h2 id="install" className="text-4xl font-bold sm:text-[44px]">
            Installing the file
          </h2>
          <div className="mt-10">
            <InstallSteps />
          </div>
          <p className="mt-10">
            <Link href="/install" className="link">
              Something not working? See the full install guide
            </Link>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="questions"
        className="wrap grid grid-cols-1 gap-x-16 gap-y-8 py-20 lg:grid-cols-[1fr_2fr]"
      >
        <h2 id="questions" className="text-4xl font-bold sm:text-[44px]">
          Questions
        </h2>
        <div className="divide-y divide-line border-y border-line">
          <Question title="Is this the same file the store gives out?">
            Yes. It comes straight from Google, Microsoft or Mozilla when you ask for it. Chrome and Edge
            files are checked against the extension&apos;s signature, and Firefox files against the checksum
            Mozilla publishes. The ZIP is the same package with the signature header taken off.
          </Question>
          <Question title="Why can't some extensions be downloaded?">
            The store decides what it hands out. Removed, private and paid extensions aren&apos;t available.
            The Chrome Web Store has also stopped serving extensions built on the older Manifest V2.
          </Question>
          <Question title="Will a downloaded extension keep itself up to date?">
            An unpacked ZIP stays at the version you downloaded. A Firefox XPI updates as usual, because
            Firefox still recognises it as the listed add-on.
          </Question>
          <Question title="What does this site keep?">
            The extension&apos;s public details, the permissions of each version, and which files were
            downloaded and when, but never by whom. There are no accounts. Your IP address is held in memory
            for a minute to stop abuse and isn&apos;t saved.
          </Question>
        </div>
      </section>
    </PageShell>
  );
}

async function PopularWall() {
  const items = await Promise.all(
    PICKS.map(async (pick) => {
      const listing = await getListing(pick.store, pick.id, 24).catch(() => null);
      return { ...pick, iconUrl: listing?.iconUrl ?? null };
    }),
  );
  return <Wall items={items} />;
}

/** Three columns where the piece would get too small for four. */
function Wall({ items }: { items: WallItem[] }) {
  return (
    <div>
      <PuzzleWall items={items} columns={4} className="hidden sm:block" />
      <PuzzleWall items={items} columns={3} className="sm:hidden" />
    </div>
  );
}

async function ExampleReport() {
  const pkg = await getPackage(EXAMPLE.store, EXAMPLE.id).catch(() => null);
  if (!pkg) return null;
  const { access } = await inspectPackage(pkg);
  return (
    <section
      aria-labelledby="access"
      className="wrap grid grid-cols-1 gap-x-16 gap-y-10 py-20 lg:grid-cols-[1fr_1.25fr] lg:py-28"
    >
      <div>
        <h2 id="access" className="text-4xl font-bold sm:text-[44px]">
          See what it can access first
        </h2>
        <p className="mt-5 text-lg leading-relaxed">
          Every extension&apos;s page lists its permissions in plain words, read from the package itself.
        </p>
        <p className="mt-4 text-lg leading-relaxed">
          More access isn&apos;t bad by itself. {EXAMPLE.label} reaches every page because it recolours every
          page. A calculator asking for the same thing would be a reason to stop.
        </p>
        <p className="mt-6">
          <Link href={extensionPath(EXAMPLE.store, EXAMPLE.id)} className="link text-lg">
            Open the full report for {EXAMPLE.label}
          </Link>
        </p>
      </div>
      <div>
        <p className="mb-5 text-lg font-semibold">
          {EXAMPLE.label} {pkg.version}
        </p>
        <AccessList items={access.items} />
      </div>
    </section>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-4 shrink-0 stroke-cobalt transition-transform group-open:rotate-45"
          strokeWidth={2.5}
          strokeLinecap="round"
        >
          <path d="M8 2v12M2 8h12" />
        </svg>
      </summary>
      <p className="max-w-[65ch] pb-6 text-[17px] leading-relaxed text-ink-soft">{children}</p>
    </details>
  );
}
