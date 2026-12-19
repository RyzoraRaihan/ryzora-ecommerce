import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/product-card";
import type { Product, Category } from "@/lib/types";

export default async function Home({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const supabase = await createClient();
  const [{ data: categories }, { data: selectedCategory }] = await Promise.all([
    supabase.from("categories").select("id,name,slug,image_url").eq("is_active", true).order("sort_order"),
    category ? supabase.from("categories").select("id,name,slug").eq("slug", category).eq("is_active", true).maybeSingle() : Promise.resolve({ data: null })
  ]);
  let productQuery = supabase.from("products").select("*, product_images(image_url,alt_text,is_primary)").eq("is_active", true);
  if (selectedCategory?.id) productQuery = productQuery.eq("category_id", selectedCategory.id);
  const { data: products } = await productQuery.order("is_featured", { ascending: false }).order("created_at", { ascending: false }).limit(24);
  const featured = (products ?? []) as Product[];
  const cats = (categories ?? []) as Category[];
  const flashSale = featured.filter((p) => p.compare_at_price !== null && p.compare_at_price > p.price).slice(0, 4);

  return <main>
    <section className="hero"><div className="container hero-grid"><div className="hero-copy"><p className="eyebrow light">THE RYZORA EDIT · 2026</p><h1>Upgrade your<br/><em>everyday.</em></h1><p>Discover smart tech and everyday essentials, thoughtfully selected to bring more to the way you live.</p><div className="hero-buttons"><Link className="button button-light" href="#featured">Shop the collection <span>↗</span></Link><Link className="text-link light-link" href="#categories">Explore categories</Link></div><div className="hero-note"><span className="dot"/> Smart Choice. Better Life.</div></div><div className="hero-art hero-product-art" aria-label="RYZORA featured technology collection"><div className="hero-glow"/><div className="hero-product hero-headphone"><span className="product-orbit"/><span className="headphone-band"/><span className="earcup earcup-left"/><span className="earcup earcup-right"/></div><div className="hero-product hero-phone"><div className="phone-camera"><i/><i/><i/></div><div className="phone-mark">R</div><small>RYZORA</small></div><div className="hero-product hero-watch"><div className="watch-strap"/><div className="watch-face"><span>10:09</span><i/></div></div><div className="hero-product-label label-tech">TECH THAT MOVES WITH YOU</div><div className="hero-product-label label-pick">THE EVERYDAY UPGRADE <span>↗</span></div></div></div></section>
    <section className="benefits"><div className="container benefit-grid"><div><b>01</b><span>Carefully selected products</span></div><div><b>02</b><span>Secure checkout</span></div><div><b>03</b><span>Cash on Delivery</span></div><div><b>04</b><span>Customer-first support</span></div></div></section>
    <section id="flash-sale" className="section flash-sale-section"><div className="container"><div className="section-head"><div><p className="eyebrow">LIMITED-TIME OFFERS</p><h2>Flash Sale</h2></div><span className="section-aside">Special prices, while stocks last</span></div>{flashSale.length ? <div className="product-grid">{flashSale.map((p) => <ProductCard key={p.id} product={p}/>)}</div> : <div className="empty-state">Flash Sale offers will appear here when a product is given a sale price in the Admin Panel.</div>}</div></section>
    <section id="categories" className="section container"><div className="section-head"><div><p className="eyebrow">FIND YOUR NEXT FAVOURITE</p><h2>Shop by category</h2></div><span className="section-aside">Explore the essentials</span></div>
      {cats.length ? <div className="category-grid">{cats.map((c) => <Link key={c.id} href={`/?category=${c.slug}#featured`} className={category === c.slug ? "category-card category-card-active" : "category-card"}>{c.image_url && <span className="category-thumb" style={{ backgroundImage: `url("${c.image_url}")` }} aria-hidden="true" />}<span className="category-mark">↗</span><b>{c.name}</b><small>Explore collection</small></Link>)}</div> : <div className="empty-state">Categories will appear here once added in Admin.</div>}
      {category && <p className="category-filter-note">Showing: {selectedCategory?.name ?? "Selected category"} · <Link href="/#featured">Clear filter</Link></p>}
    </section>
    <section id="featured" className="section section-tint"><div className="container"><div className="section-head"><div><p className="eyebrow">{selectedCategory ? "CATEGORY COLLECTION" : "HANDPICKED FOR YOU"}</p><h2>{selectedCategory?.name ?? "Featured products"}</h2></div><span className="section-aside">Quality meets everyday value</span></div>
      {featured.length ? <div className="product-grid">{featured.map((p) => <ProductCard key={p.id} product={p}/>)}</div> : <div className="empty-state">{selectedCategory ? "No products are listed in this category yet." : "Your RYZORA collection is being prepared. Add products from the Admin Panel to show them here."}</div>}
    </div></section>
    <section className="closing-cta container"><div><p className="eyebrow light">RYZORA · SMART CHOICE</p><h2>Make every choice<br/>a better one.</h2></div><Link href="#featured" className="button button-light">Shop the collection ↗</Link></section>
  </main>;
}
