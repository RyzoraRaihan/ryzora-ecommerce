import type { MetadataRoute } from "next";

// Use the verified canonical domain so crawlers discover the correct sitemap.
const siteUrl = "https://ryzorabd.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/auth", "/checkout", "/cart"]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
