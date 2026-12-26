import Link from "next/link";
import type { ReactNode } from "react";
import { Finder } from "@/components/finder";
import { Logo } from "@/components/logo";
import { SITE } from "@/lib/site";

type Props = {
  /** The home page has its own, larger finder. */
  finder?: boolean;
  query?: string;
  /** The page's title and opening lines. They share the header's mint background. */
  intro: ReactNode;
  children?: ReactNode;
};

/** The frame around every page: the header, then the main content. */
export function PageShell({ finder = true, query = "", intro, children }: Props) {
  return (
    <>
      <div className="bg-mint">
        <header className="wrap flex flex-wrap items-center gap-x-6 gap-y-4 py-5">
          <Link
            href="/"
            className="flex items-center gap-2 font-display text-[26px] font-bold tracking-tight"
          >
            <Logo />
            {SITE.name}
          </Link>
          {finder && (
            <div className="order-last w-full lg:order-none lg:mx-4 lg:w-auto lg:max-w-lg lg:flex-1">
              <Finder key={query} compact initialValue={query} />
            </div>
          )}
          <nav aria-label="Main" className="ml-auto flex gap-5 font-medium sm:gap-7">
            <Link href="/bulk" className="underline-offset-4 hover:underline">
              Bulk<span className="max-sm:hidden"> download</span>
            </Link>
            <Link href="/install" className="underline-offset-4 hover:underline">
              Install guide
            </Link>
          </nav>
        </header>
      </div>
      <main>
        {/* Overlaps the header by a pixel, so no line shows between them at odd zoom levels. */}
        <div className="-mt-px bg-mint pt-px">{intro}</div>
        {children}
      </main>
    </>
  );
}
