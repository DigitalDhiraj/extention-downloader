import type { ReactNode } from "react";

/** The two short routes. The install guide covers the exceptions. */
export function InstallSteps({ heading = "h3" }: { heading?: "h2" | "h3" }) {
  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-16">
      <Steps heading={heading} title="Chrome, Edge, Brave and Opera" file="Use the ZIP">
        <li>
          Unzip it into a folder you plan to keep. The browser reads the extension from there every time.
        </li>
        <li>
          Open <Code>chrome://extensions</Code> and turn on <strong>Developer mode</strong>.
        </li>
        <li>
          Choose <strong>Load unpacked</strong> and pick the folder that holds <Code>manifest.json</Code>.
        </li>
      </Steps>
      <Steps heading={heading} title="Firefox" file="Use the XPI">
        <li>
          Open <Code>about:addons</Code> and go to <strong>Extensions</strong>.
        </li>
        <li>
          Click the gear and choose <strong>Install Add-on From File</strong>.
        </li>
        <li>Pick the XPI and confirm. It is signed by Mozilla, so no special settings are needed.</li>
      </Steps>
    </div>
  );
}

type StepsProps = { heading: "h2" | "h3"; title: string; file: string; children: ReactNode };

function Steps({ heading: Heading, title, file, children }: StepsProps) {
  return (
    <section>
      <Heading className="text-2xl font-bold">{title}</Heading>
      <p className="mt-1 text-ink-soft">{file}</p>
      <ol className="mt-5 list-decimal space-y-3 pl-6 text-[17px] leading-relaxed marker:font-semibold marker:text-cobalt">
        {children}
      </ol>
    </section>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-mint/55 px-1.5 py-0.5 font-mono text-[0.88em]">{children}</code>;
}
