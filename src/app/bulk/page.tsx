import type { Metadata } from "next";
import { BulkTool } from "@/components/bulk-tool";
import { CopyButton } from "@/components/copy-button";
import { PageShell } from "@/components/page-shell";
import { BULK_LIMIT } from "@/lib/bulk";
import { EXAMPLE } from "@/lib/picks";
import { siteOrigin } from "@/server/origin";

export const metadata: Metadata = {
  title: "Download several extensions at once",
  description: `Paste up to ${BULK_LIMIT} Chrome, Edge or Firefox extension links and download them together in one ZIP.`,
};

export default async function BulkPage() {
  const command = `curl -fLOJ "${await siteOrigin()}/api/download/${EXAMPLE.store}/${EXAMPLE.id}?format=zip"`;
  return (
    <PageShell
      intro={
        <div className="wrap pt-6 pb-12">
          <h1 className="text-4xl font-bold sm:text-[52px] sm:leading-[1.05]">
            Download several extensions at once
          </h1>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed">
            Paste a list and get one ZIP with every package inside. Handy for backups and for setting up more
            than one computer.
          </p>
        </div>
      }
    >
      <div className="wrap py-14">
        <BulkTool />

        <section aria-labelledby="script" className="mt-24 max-w-3xl">
          <h2 id="script" className="text-3xl font-bold">
            From a script
          </h2>
          <p className="mt-3 leading-relaxed">
            Every download has a plain address, so tools like curl can fetch it.
          </p>
          <div className="mt-5 flex items-start gap-3 rounded-[14px] bg-ink p-4">
            <code className="min-w-0 flex-1 py-1 font-mono text-sm leading-relaxed break-all text-mint">
              {command}
            </code>
            <CopyButton text={command} className="text-ink" />
          </div>
          <ul className="mt-5 list-disc space-y-2 pl-5 leading-relaxed">
            <li>
              Swap <Param>chrome</Param> for <Param>edge</Param> or <Param>firefox</Param>, and use that
              store&apos;s ID.
            </li>
            <li>
              Leave out <Param>format=zip</Param> to get the original CRX or XPI.
            </li>
            <li>
              For Firefox, add <Param>v=1.2.3</Param> to get an older version.
            </li>
            <li>
              If something goes wrong, the answer is JSON with an error message. The limit is 40 files a
              minute.
            </li>
          </ul>
        </section>
      </div>
    </PageShell>
  );
}

function Param({ children }: { children: string }) {
  return <code className="rounded bg-mint/55 px-1.5 py-0.5 font-mono text-[0.88em]">{children}</code>;
}
