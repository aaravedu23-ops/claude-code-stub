import type { MetadataRoute } from "next";

/** Let search engines read the public pages, not the signed-in app or the API. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/overview", "/expenses", "/cards", "/categories", "/insights", "/import", "/settings", "/admin", "/plus", "/welcome"],
    },
    sitemap: "https://olympasone.com/sitemap.xml",
  };
}
