import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PageShell
      intro={
        <div className="wrap pt-6 pb-14">
          <h1 className="text-4xl font-bold sm:text-[52px]">There&apos;s no page here</h1>
          <p className="mt-4 max-w-[55ch] text-lg leading-relaxed">
            The address may have a typo. If you were after an extension, paste its store link in the box
            above.
          </p>
        </div>
      }
    >
      <div className="wrap py-12">
        <Link href="/" className="link text-lg">
          Go to the home page
        </Link>
      </div>
    </PageShell>
  );
}
