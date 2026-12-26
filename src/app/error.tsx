"use client";

import { useEffect } from "react";
import { PageShell } from "@/components/page-shell";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageShell
      intro={
        <div className="wrap pt-6 pb-16">
          <h1 className="text-4xl font-bold sm:text-[52px]">This page didn&apos;t load</h1>
          <p className="mt-4 max-w-[55ch] text-lg leading-relaxed">
            Something broke on our side. Trying again often helps.
            {error.digest && ` If it keeps happening, the error code is ${error.digest}.`}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-8 rounded-[14px] bg-cobalt px-6 py-3.5 text-lg font-semibold text-white transition-colors hover:bg-cobalt-deep"
          >
            Try again
          </button>
        </div>
      }
    />
  );
}
