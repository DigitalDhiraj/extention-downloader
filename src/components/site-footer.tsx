import Link from "next/link";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-mint">
      <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xl">
          <p className="font-display text-xl font-bold text-white">{SITE.name}</p>
          <p className="mt-2 text-[15px] leading-relaxed">
            An independent tool, not run or endorsed by Google, Microsoft or Mozilla. Extensions belong to the
            people who made them, so check the licence before you share or reuse one.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
          <Link href="/" className="underline-offset-4 hover:underline">
            Home
          </Link>
          <Link href="/bulk" className="underline-offset-4 hover:underline">
            Bulk download
          </Link>
          <Link href="/install" className="underline-offset-4 hover:underline">
            Install guide
          </Link>
        </nav>
      </div>
    </footer>
  );
}
