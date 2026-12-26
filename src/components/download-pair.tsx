import { DownloadLink } from "@/components/downloads";
import { Knob } from "@/components/knob";
import { downloadPath, STORE_INFO, type Store } from "@/lib/stores";

type Props = { store: Store; id: string; name: string; version: string | null };

/**
 * The two downloads, joined like puzzle pieces. They stay real links: if a download fails, the
 * server sends the visitor back to the extension's page with an explanation.
 */
export function DownloadPair({ store, id, name, version }: Props) {
  const original = STORE_INFO[store].packageType.toUpperCase();
  return (
    <div className="flex w-full max-w-xl gap-1">
      <DownloadLink
        href={downloadPath(store, id, "original", version)}
        label={`${name} as ${original}`}
        className="group relative z-10 flex flex-1 flex-col justify-center rounded-l-[14px] rounded-r-[3px] bg-cobalt py-3.5 pr-4 pl-5 text-white transition-colors hover:bg-cobalt-deep sm:pl-6"
      >
        <span className="text-lg leading-tight font-semibold sm:text-xl">Download {original}</span>
        <span className="mt-1 text-sm leading-snug text-white/85">The store&apos;s signed file</span>
        <Knob
          side="right"
          className="fill-cobalt stroke-mint transition-colors group-hover:fill-cobalt-deep"
        />
      </DownloadLink>
      <DownloadLink
        href={downloadPath(store, id, "zip", version)}
        label={`${name} as ZIP`}
        className="flex flex-1 flex-col justify-center rounded-l-[3px] rounded-r-[14px] bg-ink py-3.5 pr-4 pl-10 text-white transition-colors hover:bg-[#1d3d37] sm:pl-12"
      >
        <span className="text-lg leading-tight font-semibold sm:text-xl">Download ZIP</span>
        <span className="mt-1 text-sm leading-snug text-white/85">To unzip and load</span>
      </DownloadLink>
    </div>
  );
}
