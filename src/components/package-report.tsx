import { headers } from "next/headers";
import { after } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AccessList } from "@/components/access-list";
import { CopyButton } from "@/components/copy-button";
import { FileBrowser } from "@/components/file-browser";
import { ProblemNotice } from "@/components/problem-notice";
import { VersionHistory } from "@/components/version-history";
import { formatBytes, formatNumber, plural } from "@/lib/format";
import type { ProblemCode } from "@/lib/problems";
import { STORE_INFO } from "@/lib/stores";
import { readFile } from "@/server/files";
import { inspectPackage, type CodeFindings, type FileGroup, type PackageReport } from "@/server/inspect";
import { isAllowed } from "@/server/limits";
import { getPackage, type ExtensionPackage } from "@/server/packages";
import { toProblemCode } from "@/server/problem";
import { countDownloads, recordOpened } from "@/server/records";
import type { Target } from "@/server/target";

type Loaded = { pkg: ExtensionPackage; report: PackageReport; downloads: number };

async function load({ store, id, version }: Target): Promise<Loaded | { problem: ProblemCode }> {
  if (!isAllowed("package", await headers())) return { problem: "rate-limited" };
  try {
    const pkg = await getPackage(store, id, version);
    const [report, downloads] = await Promise.all([inspectPackage(pkg), countDownloads(store, id)]);
    return { pkg, report, downloads };
  } catch (error) {
    return { problem: toProblemCode(error) };
  }
}

/** Everything learned from opening the package: access, file details, code and versions. */
export async function PackageReportView(target: Target) {
  const { store, id, version } = target;
  const loaded = await load(target);
  if ("problem" in loaded) return <ProblemNotice code={loaded.problem} store={store} />;

  const { pkg, report, downloads } = loaded;
  after(() => recordOpened(pkg, report, version === null));
  const manifestFile = readFile(pkg, "manifest.json");

  return (
    <>
      <div className="grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-[1fr_340px]">
        <section aria-labelledby="access">
          <h2 id="access" className="text-3xl font-bold">
            What it can access
          </h2>
          <p className="mt-2 max-w-[65ch] leading-relaxed text-ink-soft">
            Read from the extension&apos;s own manifest. An ad blocker has to see every page to work, so ask
            whether this list fits the job, not whether it is short.
          </p>
          <div className="mt-7">
            {report.access.items.length > 0 ? (
              <AccessList items={report.access.items} />
            ) : (
              <p className="text-lg">It doesn&apos;t ask for any permissions.</p>
            )}
          </div>
          {report.access.optional.length > 0 && (
            <details className="mt-8 rounded-[14px] bg-mint-pale px-5 py-4">
              <summary className="font-semibold">
                It can also ask you for {plural(report.access.optional.length, "more permission")} later
              </summary>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                {report.access.optional.map((item) => (
                  <li key={`${item.source}:${item.title}`}>{item.title}</li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <aside aria-labelledby="file">
          <h2 id="file" className="text-3xl font-bold">
            The file
          </h2>
          <FileFacts target={target} report={report} fileCount={pkg.entries.length} downloads={downloads} />
        </aside>
      </div>

      <InsideSection report={report} />

      {manifestFile && (
        <section aria-labelledby="source" className="mt-20">
          <h2 id="source" className="text-3xl font-bold">
            Source files
          </h2>
          <p className="mt-2 mb-6 max-w-[65ch] text-ink-soft">
            Read-only copies. Nothing in here runs while you look at it.
          </p>
          <FileBrowser
            store={store}
            id={id}
            version={version}
            entries={pkg.entries}
            initialFile={manifestFile}
          />
        </section>
      )}

      <Suspense>
        <VersionHistory store={store} id={id} current={report.version} />
      </Suspense>
    </>
  );
}

function FileFacts({
  target,
  report,
  fileCount,
  downloads,
}: {
  target: Target;
  report: PackageReport;
  fileCount: number;
  downloads: number;
}) {
  const { integrity } = report;
  const isOldFormat = report.manifestVersion === 2 && target.store !== "firefox";
  return (
    <>
      <div
        className={`mt-5 rounded-[14px] px-4 py-3.5 ${
          integrity.status === "verified" ? "bg-low-pale text-low" : "bg-medium-pale text-medium"
        }`}
      >
        <p className="flex items-center gap-2 font-semibold">
          {integrity.status === "verified" && (
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4 fill-none stroke-current"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 8.5 L6.2 12.2 L13.5 4" />
            </svg>
          )}
          {integrity.title}
        </p>
        <p className="mt-1 text-[15px] leading-normal">{integrity.detail}</p>
      </div>
      {isOldFormat && (
        <p className="mt-3 rounded-[14px] bg-medium-pale px-4 py-3.5 text-[15px] leading-normal text-medium">
          Built on Manifest V2. Current versions of Chrome won&apos;t run it.
        </p>
      )}
      <dl className="mt-5 divide-y divide-line">
        <Fact term="Download size">{formatBytes(report.size)}</Fact>
        <Fact term="Unpacked">
          {formatBytes(report.unpackedSize)} in {plural(fileCount, "file")}
        </Fact>
        {report.manifestVersion && <Fact term="Manifest">Version {report.manifestVersion}</Fact>}
        {report.minimumBrowser && <Fact term="Needs">{report.minimumBrowser} or newer</Fact>}
        {downloads > 0 && <Fact term="Downloaded here">{plural(downloads, "time")}</Fact>}
        <LongFact term={target.store === "firefox" ? "Add-on slug" : "Extension ID"} value={target.id} />
        <LongFact
          term={`SHA-256 of the ${STORE_INFO[target.store].packageType.toUpperCase()}`}
          value={report.sha256}
        />
      </dl>
    </>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-ink-soft">{term}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function LongFact({ term, value }: { term: string; value: string }) {
  return (
    <div className="py-2.5">
      <dt className="flex items-center justify-between gap-4 text-ink-soft">
        {term}
        <CopyButton text={value} />
      </dt>
      <dd className="mt-1 font-mono text-[13px] leading-normal break-all">{value}</dd>
    </div>
  );
}

function GroupBars({ groups, total }: { groups: FileGroup[]; total: number }) {
  return (
    <div>
      <h3 className="text-xl font-bold">What takes up the space</h3>
      <ul className="mt-3 space-y-3 text-[15px]">
        {groups.map((group) => (
          <li key={group.label}>
            <div className="flex justify-between gap-4">
              <span>{group.label}</span>
              <span className="text-ink-soft tabular-nums">{formatBytes(group.size)}</span>
            </div>
            <div className="mt-1 h-2 rounded-[3px] bg-mint-pale">
              <div
                className="h-full rounded-[3px] bg-mint-deep"
                style={{ width: `${Math.max(1, (group.size / Math.max(total, 1)) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SHOWN_ADDRESSES = 18;

function InsideSection({ report: { code, groups, unpackedSize } }: { report: PackageReport }) {
  const warnings = [
    code.evalFiles.length > 0 && {
      title: "Turns text into code while it runs",
      detail: `It uses eval or new Function in ${nameFiles(code.evalFiles)}. Some older libraries do this, but it makes the code harder to check.`,
    },
    code.obfuscatedFiles.length > 0 && {
      title: "Has scrambled code",
      detail: `Names such as _0x3fa2 appear throughout ${nameFiles(code.obfuscatedFiles)}. Stores don't allow code that hides what it does, so be careful with this one.`,
    },
    code.remoteScripts.length > 0 && {
      title: "Loads scripts from the web",
      detail: `${nameFiles(code.remoteScripts.map((script) => script.path))} points to ${code.remoteScripts[0].url}. A remote script can change without an update to the extension.`,
    },
  ].filter((warning) => warning !== false);
  const [shown, rest] = [code.addresses.slice(0, SHOWN_ADDRESSES), code.addresses.slice(SHOWN_ADDRESSES)];

  return (
    <section aria-labelledby="inside" className="mt-20">
      <h2 id="inside" className="text-3xl font-bold">
        Inside the package
      </h2>
      <div className="mt-6 grid grid-cols-1 gap-x-14 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <h3 className="text-xl font-bold">Worth a closer look</h3>
          {warnings.length === 0 ? (
            <p className="mt-3 leading-relaxed">
              Nothing stood out in {plural(code.scannedFiles, "code file")}: no eval, no scrambled names and
              no scripts loaded from the web. That&apos;s a quick scan, not a guarantee.
            </p>
          ) : (
            <ul className="mt-3 space-y-5">
              {warnings.map((warning) => (
                <li key={warning.title}>
                  <p className="text-[17px] font-medium">{warning.title}</p>
                  <p className="mt-1 leading-relaxed break-words text-ink-soft">{warning.detail}</p>
                </li>
              ))}
            </ul>
          )}
          {!code.complete && (
            <p className="mt-4 text-[15px] text-ink-soft">
              This package is large, so only its smaller files were scanned.
            </p>
          )}
        </div>
        <div>
          <h3 className="text-xl font-bold">Web addresses it mentions</h3>
          {code.addresses.length === 0 ? (
            <p className="mt-3 leading-relaxed">None. The code doesn&apos;t name any website.</p>
          ) : (
            <>
              <p className="mt-3 leading-relaxed text-ink-soft">
                A mention isn&apos;t proof that it contacts the site. Help links and code comments count too.
              </p>
              <AddressList addresses={shown} />
              {rest.length > 0 && (
                <details className="mt-3">
                  <summary className="link w-fit">Show {formatNumber(rest.length)} more</summary>
                  <AddressList addresses={rest.slice(0, 300)} />
                </details>
              )}
            </>
          )}
        </div>
        <GroupBars groups={groups} total={unpackedSize} />
      </div>
    </section>
  );
}

function AddressList({ addresses }: { addresses: CodeFindings["addresses"] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[13.5px]">
      {addresses.map(({ host, count }) => (
        <li key={host} className="break-all">
          {host}
          {count > 1 && <span className="text-ink-soft"> ×{formatNumber(count)}</span>}
        </li>
      ))}
    </ul>
  );
}

function nameFiles(paths: string[]): string {
  const unique = [...new Set(paths)];
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique[0]}, ${unique[1]} and ${plural(unique.length - 2, "other file")}`;
}
