import type { MetadataRoute } from "next";

const SITE = "https://olympasone.com";

/** Public pages for search engines. Everything behind sign-in stays out. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/sign-in`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/refunds`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
