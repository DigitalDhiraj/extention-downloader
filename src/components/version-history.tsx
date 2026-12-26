import Link from "next/link";
import { DownloadLink } from "@/components/downloads";
import { permissionTitle } from "@/lib/access";
import { capitalise, formatBytes, formatDate } from "@/lib/format";
import { downloadPath, extensionPath, STORE_INFO, storeName, type Store } from "@/lib/stores";
import { fetchFirefoxVersions } from "@/server/firefox";
import { toProblemCode } from "@/server/problem";
import { seenVersions } from "@/server/records";

type Row = {
  version: string;
  date: string;
  size: number;
  added: string[];
  removed: string[];
};

const SHOWN = 10;

/** Firefox Add-ons lists every old version. The other stores don't, so for those we show what we've seen. */
export async function VersionHistory({ store, id, current }: { store: Store; id: string; current: string }) {
  const versions =
    store === "firefox"
      ? await fetchFirefoxVersions(id, SHOWN + 1)
          .then((list) => list.map(({ releasedAt, ...rest }) => ({ ...rest, date: releasedAt })))
          .catch((error) => {
            toProblemCode(error);
            return [];
          })
      : await seenVersions(store, id);
  if (versions.length < 2) return null;

  const rows: Row[] = versions.slice(0, SHOWN).map((version, index) => {
    const previous = versions[index + 1];
    return {
      version: version.version,
      date: version.date,
      size: version.size,
      added: previous ? version.permissions.filter((item) => !previous.permissions.includes(item)) : [],
      removed: previous ? previous.permissions.filter((item) => !version.permissions.includes(item)) : [],
    };
  });
  const downloadable = store === "firefox";

  return (
    <section aria-labelledby="versions" className="mt-20">
      <h2 id="versions" className="text-3xl font-bold">
        Versions
      </h2>
      <p className="mt-2 max-w-[65ch] text-ink-soft">
        {downloadable
          ? "Older versions can bring back something an update removed, but they also miss later security fixes."
          : `${capitalise(storeName(store))} only hands out the current version. These are the versions people have opened here.`}
      </p>
      {/* "relative" keeps the screen-reader text in the cells inside the scrolling area. */}
      <div role="region" aria-labelledby="versions" tabIndex={0} className="relative mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="text-sm text-ink-soft">
            <tr className="border-b border-ink">
              <th className="py-2 pr-6 font-medium">Version</th>
              <th className="py-2 pr-6 font-medium">{downloadable ? "Released" : "First opened here"}</th>
              <th className="py-2 pr-6 font-medium">Size</th>
              <th className="w-full py-2 pr-6 font-medium">Access changes</th>
              {downloadable && <th className="py-2 font-medium">Files</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.version} className="align-baseline">
                <th scope="row" className="py-3 pr-6 font-semibold whitespace-nowrap">
                  {downloadable && row.version !== current ? (
                    <Link href={extensionPath(store, id, row.version)} prefetch={false} className="link">
                      {row.version}
                    </Link>
                  ) : (
                    row.version
                  )}
                </th>
                <td className="py-3 pr-6 whitespace-nowrap">{formatDate(row.date)}</td>
                <td className="py-3 pr-6 whitespace-nowrap tabular-nums">{formatBytes(row.size)}</td>
                <td className="py-3 pr-6">
                  {row.added.map((item) => (
                    <p key={item} className="text-high">
                      Added: {permissionTitle(item)}
                    </p>
                  ))}
                  {row.removed.map((item) => (
                    <p key={item} className="text-low">
                      Removed: {permissionTitle(item)}
                    </p>
                  ))}
                  {row.added.length + row.removed.length === 0 && <span className="text-ink-soft">None</span>}
                </td>
                {downloadable && (
                  <td className="py-3 whitespace-nowrap">
                    <DownloadLink
                      href={downloadPath(store, id, "original", row.version)}
                      label={`version ${row.version} as ${STORE_INFO[store].packageType.toUpperCase()}`}
                      className="link"
                    >
                      {STORE_INFO[store].packageType.toUpperCase()}
                      <span className="sr-only"> of version {row.version}</span>
                    </DownloadLink>
                    <DownloadLink
                      href={downloadPath(store, id, "zip", row.version)}
                      label={`version ${row.version} as ZIP`}
                      className="link ml-4"
                    >
                      ZIP<span className="sr-only"> of version {row.version}</span>
                    </DownloadLink>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
