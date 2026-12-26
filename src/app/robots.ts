import type { MetadataRoute } from "next";
import { siteOrigin } from "@/server/origin";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/search"] },
    sitemap: `${await siteOrigin()}/sitemap.xml`,
  };
}
