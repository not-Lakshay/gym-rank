import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// /p/ counts poster scans, and a crawler isn't one. /api stays open: link
// previews fetch the share card from there.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/p/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
