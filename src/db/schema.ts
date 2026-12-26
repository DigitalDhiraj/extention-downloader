import {
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Level } from "@/lib/access";
import type { Store } from "@/lib/stores";

/** One row per extension: the store listing, cached, plus what we learned from opening the package. */
export const extensions = pgTable(
  "extensions",
  {
    id: serial("id").primaryKey(),
    store: text("store").$type<Store>().notNull(),
    /** 32-letter ID for Chrome and Edge, slug for Firefox. */
    storeId: text("store_id").notNull(),
    name: text("name").notNull(),
    summary: text("summary"),
    developer: text("developer"),
    iconUrl: text("icon_url"),
    users: integer("users"),
    rating: real("rating"),
    ratingCount: integer("rating_count"),
    version: text("version"),
    storeUpdatedAt: timestamp("store_updated_at", { withTimezone: true }),
    /** Null until the store listing has been read, e.g. when a file was downloaded straight from the API. */
    listingFetchedAt: timestamp("listing_fetched_at", { withTimezone: true }),
    /** Null until someone opens the extension's page and the package has been inspected. */
    accessLevel: text("access_level").$type<Level>(),
    accessHeadline: text("access_headline"),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("extensions_store_store_id_idx").on(table.store, table.storeId),
    index("extensions_last_opened_at_idx").on(table.lastOpenedAt),
  ],
);

/** A record of every version we have opened, so permission changes show up over time. */
export const extensionVersions = pgTable(
  "extension_versions",
  {
    id: serial("id").primaryKey(),
    extensionId: integer("extension_id")
      .notNull()
      .references(() => extensions.id, { onDelete: "cascade" }),
    version: text("version").notNull(),
    packageSize: integer("package_size").notNull(),
    sha256: text("sha256").notNull(),
    manifestVersion: integer("manifest_version"),
    /** API permissions and host patterns together, the way the manifest lists them. */
    permissions: jsonb("permissions").$type<string[]>().notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("extension_versions_extension_version_idx").on(table.extensionId, table.version)],
);

/** One row per download. Nothing here identifies the person who downloaded. */
export const downloads = pgTable(
  "downloads",
  {
    id: serial("id").primaryKey(),
    extensionId: integer("extension_id")
      .notNull()
      .references(() => extensions.id, { onDelete: "cascade" }),
    version: text("version"),
    format: text("format").$type<"crx" | "xpi" | "zip">().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("downloads_extension_id_idx").on(table.extensionId)],
);
