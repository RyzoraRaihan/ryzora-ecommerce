import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ryzora-ecommerce.vercel.app";
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin/", "/auth/", "/checkout/", "/cart/"] }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
