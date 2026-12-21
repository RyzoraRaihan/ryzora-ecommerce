import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/product-card";
import type { Category, Product } from "@/lib/types";

export const metadata: Metadata = {
  title: "Shop All Products | RYZORA Bangladesh",
  description: "Explore mobile accessories, gadgets and everyday tech essentials at RYZORA Bangladesh. Search and browse the collection."
};

type ShopSearch = { q?: string; category?: string; sort?: string; min?: string; max?: string };
export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopSearch> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 80);
  const categorySlug = (params.category ?? "").trim();
  const sort = params.sort ?? "newest";
  const minPrice = params.min && /^\d+(?:\.\d{1,2})?$/.test(params.min) ? Number(params.min) : null;
  const maxPrice = params.max && /^\d+(?:\.\d{1,2})?$/.test(params.max) ? Number(params.max) : null;
  const supabase = await createClient();
  const [{ data: categories }, { data: selectedCategory }] = await Promise.all([
    supabase.from("categories").select("id,name,slug").eq("is_active", true).order("sort_order"),
    categorySlug ? supabase.from("categories").select("id,name,slug").eq("slug", categorySlug).eq("is_active", true).maybeSingle() : Promise.resolve({ data: null })
  ]);
  let query = supabase.from("products").select("*,product_images(image_url,alt_text,is_primary)").eq("is_active", true);
  const searchTerm = q.replace(/[%_(),]/g, "").trim();
  if (searchTerm) query = query.or(`name.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%,sku.ilike.%${searchTerm}%`);
  if (selectedCategory?.id) query = query.eq("category_id", selectedCategory.id);
  if (minPrice !== null) query = query.gte("price", minPrice);
  if (maxPrice !== null) query = query.lte("price", maxPrice);
  if (sort === "price-low") query = query.order("price", { ascending: true });
  else if (sort === "price-high") query = query.order("price", { ascending: false });
  else if (sort === "name") query = query.order("name", { ascending: true });
  else if (sort === "featured") query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
  else query = query.order("created_at", { ascending: false });
  const { data } = await query.limit(48);
  const products = (data ?? []) as Product[];
  const cats = (categories ?? []) as Category[];
  return <main className="shop-page container">
    <div className="shop-heading"><div><p className="eyebrow">THE RYZORA COLLECTION</p><h1>Shop all products</h1><p>Find the right everyday tech, accessories and smart essentials.</p></div><span className="shop-count">{products.length} {products.length === 1 ? "product" : "products"} found</span></div>
    <form className="shop-filters" action="/shop" method="get">
      <label className="shop-filter-search"><span>Search</span><input type="search" name="q" defaultValue={q} placeholder="Search by product name..." /></label>
      <label><span>Category</span><select name="category" defaultValue={categorySlug}><option value="">All categories</option>{cats.map((cat) => <option key={cat.id} value={cat.slug}>{cat.name}</option>)}</select></label>
      <label><span>Min price (৳)</span><input type="number" name="min" min="0" inputMode="numeric" placeholder="0" defaultValue={params.min ?? ""}/></label>
      <label><span>Max price (৳)</span><input type="number" name="max" min="0" inputMode="numeric" placeholder="No limit" defaultValue={params.max ?? ""}/></label>
      <label><span>Sort by</span><select name="sort" defaultValue={sort}><option value="newest">Newest first</option><option value="featured">Featured first</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name: A–Z</option></select></label>
      <button className="button shop-filter-submit" type="submit">Apply filters</button>
      {(q || categorySlug || params.min || params.max || sort !== "newest") && <Link className="shop-clear" href="/shop">Clear all</Link>}
    </form>
    {(selectedCategory || q || minPrice !== null || maxPrice !== null) && <div className="shop-active-filter" aria-live="polite"><span>Active filters</span>{selectedCategory && <strong>{selectedCategory.name}</strong>}{q && <strong>Search: “{q}”</strong>}{minPrice !== null && <strong>From ৳{minPrice.toLocaleString("en-BD")}</strong>}{maxPrice !== null && <strong>Up to ৳{maxPrice.toLocaleString("en-BD")}</strong>}</div>}
    {products.length ? <div className="product-grid shop-product-grid">{products.map((product) => <ProductCard key={product.id} product={product}/>)}</div> : <div className="shop-empty"><strong>No products found</strong><p>Try another search or clear the filters to browse all products.</p><Link className="button" href="/shop">View all products</Link></div>}
  </main>;
}
