import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

// Keep sitemap URLs on the verified Search Console property domain.
const siteUrl = "https://ryzorabd.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from("products").select("slug,updated_at").eq("is_active", true),
    supabase.from("categories").select("slug").eq("is_active", true)
  ]);
  const staticRoutes = [
    "", "/policies", "/track-order"
  ];
  return [
    ...staticRoutes.map((path) => ({
      url: `${siteUrl}${path}`,
      changeFrequency: path === "" ? "daily" as const : "monthly" as const,
      priority: path === "" ? 1 : 0.5
    })),
    ...(products ?? []).map((product) => ({
      url: `${siteUrl}/product/${product.slug}`,
      lastModified: product.updated_at ? new Date(product.updated_at) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8
    })),
    ...(categories ?? []).map((category) => ({
      url: `${siteUrl}/?category=${encodeURIComponent(category.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.6
    }))
  ];
}
