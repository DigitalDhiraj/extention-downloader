import { and, count, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { downloads, extensions, extensionVersions } from "@/db/schema";
import { listPermissions, type Level } from "@/lib/access";
import type { Listing } from "@/lib/listing";
import type { Store } from "@/lib/stores";
import type { PackageReport } from "@/server/inspect";
import type { ExtensionPackage } from "@/server/packages";

/** The database adds caching and history. If it is down, downloads should still work. */
async function attempt<T>(what: string, work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (error) {
    console.error(`Database: ${what} failed`, error);
    return fallback;
  }
}

type SavedListing = { listing: Listing; fetchedAt: Date | null };

export function readListing(store: Store, id: string): Promise<SavedListing | null> {
  return attempt<SavedListing | null>(
    "reading a listing",
    async () => {
      const [row] = await db
        .select()
        .from(extensions)
        .where(and(eq(extensions.store, store), eq(extensions.storeId, id)))
        .limit(1);
      return row ? { listing: toListing(row), fetchedAt: row.listingFetchedAt } : null;
    },
    null,
  );
}

export function saveListing(listing: Listing): Promise<void> {
  return attempt(
    "saving a listing",
    async () => {
      const details = {
        name: listing.name,
        summary: listing.summary,
        developer: listing.developer,
        iconUrl: listing.iconUrl,
        users: listing.users,
        rating: listing.rating,
        ratingCount: listing.ratingCount,
        version: listing.version,
        storeUpdatedAt: listing.updatedAt ? new Date(listing.updatedAt) : null,
        listingFetchedAt: new Date(),
      };
      await db
        .insert(extensions)
        .values({ store: listing.store, storeId: listing.id, ...details })
        .onConflictDoUpdate({ target: [extensions.store, extensions.storeId], set: details });
    },
    undefined,
  );
}

/** Finds the extension's row, adding a bare one for files requested before their listing was read. */
async function extensionRowId(pkg: { store: Store; id: string; name: string }): Promise<number> {
  const [row] = await db
    .insert(extensions)
    .values({ store: pkg.store, storeId: pkg.id, name: pkg.name })
    .onConflictDoUpdate({ target: [extensions.store, extensions.storeId], set: { storeId: pkg.id } })
    .returning({ id: extensions.id });
  return row.id;
}

export function recordOpened(pkg: ExtensionPackage, report: PackageReport, isLatest: boolean): Promise<void> {
  return attempt(
    "recording an opened extension",
    async () => {
      const extensionId = await extensionRowId(pkg);
      if (isLatest) {
        await db
          .update(extensions)
          .set({
            lastOpenedAt: new Date(),
            accessLevel: report.access.level,
            accessHeadline: report.access.headline,
          })
          .where(eq(extensions.id, extensionId));
      }
      await db
        .insert(extensionVersions)
        .values({
          extensionId,
          version: report.version,
          packageSize: report.size,
          sha256: report.sha256,
          manifestVersion: report.manifestVersion,
          permissions: listPermissions(pkg.manifest),
        })
        .onConflictDoNothing();
    },
    undefined,
  );
}

export function recordDownload(
  extension: { store: Store; id: string; name: string; version: string | null },
  format: "crx" | "xpi" | "zip",
): Promise<void> {
  return attempt(
    "recording a download",
    async () => {
      const extensionId = await extensionRowId(extension);
      await db.insert(downloads).values({ extensionId, version: extension.version, format });
    },
    undefined,
  );
}

export function countDownloads(store: Store, id: string): Promise<number> {
  return attempt(
    "counting downloads",
    async () => {
      const [row] = await db
        .select({ total: count() })
        .from(downloads)
        .innerJoin(extensions, eq(downloads.extensionId, extensions.id))
        .where(and(eq(extensions.store, store), eq(extensions.storeId, id)));
      return row?.total ?? 0;
    },
    0,
  );
}

export type OpenedExtension = Listing & { access: { level: Level; headline: string } };

export function recentlyOpened(limit: number): Promise<OpenedExtension[]> {
  return attempt(
    "reading recent extensions",
    async () => {
      const rows = await db
        .select()
        .from(extensions)
        .where(and(isNotNull(extensions.lastOpenedAt), isNotNull(extensions.accessLevel)))
        .orderBy(desc(extensions.lastOpenedAt))
        .limit(limit);
      return rows.flatMap((row) =>
        row.accessLevel && row.accessHeadline
          ? [{ ...toListing(row), access: { level: row.accessLevel, headline: row.accessHeadline } }]
          : [],
      );
    },
    [],
  );
}

export type SeenVersion = { version: string; size: number; permissions: string[]; date: string };

export function seenVersions(store: Store, id: string): Promise<SeenVersion[]> {
  return attempt(
    "reading versions",
    async () => {
      const rows = await db
        .select({
          version: extensionVersions.version,
          size: extensionVersions.packageSize,
          permissions: extensionVersions.permissions,
          firstSeenAt: extensionVersions.firstSeenAt,
        })
        .from(extensionVersions)
        .innerJoin(extensions, eq(extensionVersions.extensionId, extensions.id))
        .where(and(eq(extensions.store, store), eq(extensions.storeId, id)))
        .orderBy(desc(extensionVersions.firstSeenAt))
        .limit(12);
      return rows.map(({ firstSeenAt, ...row }) => ({ ...row, date: firstSeenAt.toISOString() }));
    },
    [],
  );
}

/** Newest first, for the sitemap. */
export function openedExtensions(limit: number) {
  return attempt(
    "reading extensions for the sitemap",
    () =>
      db
        .select({ store: extensions.store, id: extensions.storeId, updatedAt: extensions.lastOpenedAt })
        .from(extensions)
        .where(isNotNull(extensions.lastOpenedAt))
        .orderBy(desc(extensions.lastOpenedAt))
        .limit(limit),
    [],
  );
}

function toListing(row: typeof extensions.$inferSelect): Listing {
  return {
    store: row.store,
    id: row.storeId,
    name: row.name,
    summary: row.summary,
    developer: row.developer,
    iconUrl: row.iconUrl,
    users: row.users,
    rating: row.rating,
    ratingCount: row.ratingCount,
    version: row.version,
    updatedAt: row.storeUpdatedAt?.toISOString() ?? null,
  };
}
