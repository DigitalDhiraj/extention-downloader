import { PageShell } from "@/components/page-shell";

export default function Loading() {
  return (
    <PageShell
      intro={
        <div role="status" className="wrap pt-6 pb-12 lg:pt-10">
          <span className="sr-only">Opening the extension…</span>
          <div aria-hidden="true" className="flex animate-pulse items-start gap-5">
            <div className="size-[76px] shrink-0 rounded-[14px] bg-white" />
            <div className="flex-1 space-y-4">
              <div className="h-10 w-72 max-w-full rounded bg-mint-deep/60" />
              <div className="h-5 w-52 max-w-full rounded bg-mint-deep/40" />
            </div>
          </div>
          <div
            aria-hidden="true"
            className="mt-8 h-6 w-full max-w-xl animate-pulse rounded bg-mint-deep/40"
          />
          <div
            aria-hidden="true"
            className="mt-8 h-[68px] w-full max-w-xl animate-pulse rounded-[14px] bg-mint-deep/60"
          />
        </div>
      }
    />
  );
}
