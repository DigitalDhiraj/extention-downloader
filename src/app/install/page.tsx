import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Code, InstallSteps } from "@/components/install-steps";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = {
  title: "How to install a downloaded extension",
  description:
    "Install a downloaded CRX, ZIP or XPI file in Chrome, Edge, Brave, Opera, Vivaldi or Firefox, and fix the errors that come up most.",
};

const EXTENSION_PAGES = [
  ["Chrome", "chrome://extensions"],
  ["Edge", "edge://extensions"],
  ["Brave", "brave://extensions"],
  ["Opera", "opera://extensions"],
  ["Vivaldi", "vivaldi://extensions"],
];

export default function InstallPage() {
  return (
    <PageShell
      intro={
        <div className="wrap pt-6 pb-12">
          <h1 className="text-4xl font-bold sm:text-[52px] sm:leading-[1.05]">
            Install a downloaded extension
          </h1>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed">
            If the store works for you, install from there: updates are automatic. Use a file when the store
            is blocked, when you need an older version, or when you want to read the code first.
          </p>
        </div>
      }
    >
      <div className="wrap py-14">
        <InstallSteps heading="h2" />

        <section aria-labelledby="pages" className="mt-20 max-w-xl">
          <h2 id="pages" className="text-3xl font-bold">
            Where the extensions page is
          </h2>
          <p className="mt-2 text-ink-soft">
            Type the address yourself. Browsers don&apos;t let websites link to it.
          </p>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {EXTENSION_PAGES.map(([browser, address]) => (
              <div key={browser} className="flex justify-between gap-6 py-3">
                <dt className="font-medium">{browser}</dt>
                <dd>
                  <Code>{address}</Code>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="trouble" className="mt-20">
          <h2 id="trouble" className="text-3xl font-bold">
            When it doesn&apos;t work
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2">
            <Fix title="“Manifest file is missing or unreadable”">
              The wrong folder was picked. Choose the one that has <Code>manifest.json</Code> directly inside
              it. Unzipping sometimes creates a folder within a folder.
            </Fix>
            <Fix title="“Unsupported manifest version”">
              The extension was built on the older Manifest V2, which current versions of Chrome won&apos;t
              run. Look for a newer version, or for the same extension on Firefox Add-ons.
            </Fix>
            <Fix title="Chrome won't take the CRX file">
              Many setups only accept CRX files that come through the store. Use the ZIP with Load unpacked
              instead.
            </Fix>
            <Fix title="Developer mode is missing or greyed out">
              Work and school computers often turn it off. That is your administrator&apos;s decision, and a
              downloaded file doesn&apos;t get around it.
            </Fix>
            <Fix title="The extension stays on an old version">
              Unpacked extensions don&apos;t update themselves. Download the ZIP again, replace the files in
              the same folder, then press the reload arrow on the extensions page.
            </Fix>
            <Fix title="A Chrome extension in Firefox">
              Firefox only keeps add-ons signed by Mozilla. To try an unpacked one, open{" "}
              <Code>about:debugging</Code>, choose This Firefox, then Load Temporary Add-on. It is gone after
              a restart.
            </Fix>
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function Fix({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="mt-2 max-w-[58ch] leading-relaxed">{children}</p>
    </section>
  );
}
