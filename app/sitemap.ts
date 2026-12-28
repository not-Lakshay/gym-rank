import type { MetadataRoute } from "next";
import { collegeOptions } from "@/lib/cached";
import { siteUrl } from "@/lib/site";

/** The public pages, and every college board that has someone on it. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const colleges = await collegeOptions().catch(() => []);
  return [
    ...["", "/global", "/colleges", "/scoring", "/privacy", "/terms"],
    ...colleges.filter((c) => c.lifters > 0).map((c) => `/c/${c.slug}`),
  ].map((path) => ({ url: siteUrl + path }));
}
