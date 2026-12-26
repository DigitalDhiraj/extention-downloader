import type { MetadataRoute } from "next";
import { extensionPath } from "@/lib/stores";
import { siteOrigin } from "@/server/origin";
import { openedExtensions } from "@/server/records";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
  const extensions = await openedExtensions(5000);
  return [
    ...["/", "/bulk", "/install"].map((path) => ({ url: `${origin}${path}` })),
    ...extensions.map(({ store, id, updatedAt }) => ({
      url: `${origin}${extensionPath(store, id)}`,
      lastModified: updatedAt ?? undefined,
    })),
  ];
}
