import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ryzora-ecommerce.vercel.app";
  const supabase = await createClient();
  const { data: products } = await supabase.from("products").select("slug,updated_at").eq("is_active", true);
  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    ...(products ?? []).map((product) => ({
      url: `${siteUrl}/product/${product.slug}`,
      lastModified: product.updated_at ? new Date(product.updated_at) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.7
    }))
  ];
}
