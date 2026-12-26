import Link from "next/link";
import { LEVEL_STYLE } from "@/components/access-list";
import { DownloadLink } from "@/components/downloads";
import { ExtensionIcon } from "@/components/extension-icon";
import { downloadPath, extensionPath, STORE_INFO } from "@/lib/stores";
import { recentlyOpened } from "@/server/records";

/** The last few extensions anyone opened, with the most important thing to know about each. */
export async function RecentTable() {
  const recent = await recentlyOpened(8);
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="recent" className="wrap pb-24">
      <h2 id="recent" className="text-4xl font-bold sm:text-[44px]">
        Recently opened here
      </h2>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {recent.map((item) => {
          const original = STORE_INFO[item.store].packageType;
          return (
            <li
              key={`${item.store}/${item.id}`}
              className="grid grid-cols-[40px_1fr_auto] items-center gap-x-4 gap-y-2 py-4 lg:grid-cols-[40px_1fr_1.2fr_auto]"
            >
              <ExtensionIcon src={item.iconUrl} name={item.name} size={40} />
              <div className="min-w-0">
                <Link
                  href={extensionPath(item.store, item.id)}
                  prefetch={false}
                  className="block truncate text-lg font-semibold underline-offset-4 hover:underline"
                >
                  {item.name}
                </Link>
                <p className="truncate text-[15px] text-ink-soft">
                  {STORE_INFO[item.store].label}
                  {item.version && `, version ${item.version}`}
                </p>
              </div>
              <p className="col-span-3 col-start-1 row-start-2 text-[15px] lg:col-span-1 lg:col-start-3 lg:row-start-1">
                <span
                  className={`inline-block rounded-md px-2 py-0.5 font-medium ${LEVEL_STYLE[item.access.level]}`}
                >
                  {item.access.headline}
                </span>
              </p>
              <p className="flex gap-4 lg:col-start-4">
                <DownloadLink
                  href={downloadPath(item.store, item.id, "original")}
                  label={`${item.name} as ${original.toUpperCase()}`}
                  className="link"
                >
                  {original.toUpperCase()}
                  <span className="sr-only"> of {item.name}</span>
                </DownloadLink>
                <DownloadLink
                  href={downloadPath(item.store, item.id, "zip")}
                  label={`${item.name} as ZIP`}
                  className="link"
                >
                  ZIP<span className="sr-only"> of {item.name}</span>
                </DownloadLink>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
