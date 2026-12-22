import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/product-card";
import { HeroShowcase } from "@/components/hero-showcase";
import type { Product, Category } from "@/lib/types";

export default async function Home({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const supabase = await createClient();
  const [{ data: categories }, { data: selectedCategory }, { data: bannerRows }] = await Promise.all([
    supabase.from("categories").select("id,name,slug,image_url").eq("is_active", true).order("sort_order"),
    category ? supabase.from("categories").select("id,name,slug").eq("slug", category).eq("is_active", true).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("home_banners").select("id,title,subtitle,image_url,link_url,sort_order").eq("is_active", true).order("sort_order").limit(5)
  ]);
  let productQuery = supabase.from("products").select("*, product_images(image_url,alt_text,is_primary)").eq("is_active", true);
  if (selectedCategory?.id) productQuery = productQuery.eq("category_id", selectedCategory.id);
  const { data: products } = await productQuery.order("is_featured", { ascending: false }).order("created_at", { ascending: false }).limit(36);
  const featured = (products ?? []) as Product[];
  const cats = (categories ?? []) as Category[];
  const flashSale = featured.filter((p) => p.compare_at_price !== null && p.compare_at_price > p.price).slice(0, 4);
  const banners = bannerRows ?? [];
  const flashSaleIds = new Set(flashSale.map((product) => product.id));
  const featuredPicks = category
    ? []
    : featured.filter((product) => product.is_featured && !flashSaleIds.has(product.id)).slice(0, 4);
  const featuredPickIds = new Set(featuredPicks.map((product) => product.id));
  const latestProducts = featured.filter((product) => !flashSaleIds.has(product.id) && !featuredPickIds.has(product.id));

  return <main>
    {banners.length ? <HeroShowcase banners={banners}/> : <section className="hero hero-accessories"><div className="container hero-grid"><div className="hero-copy"><p className="eyebrow">RYZORA ACCESSORIES</p><h1>Smart gear.<br/><em>Better days.</em></h1><p>Discover the mobile accessories that keep you connected, powered and ready for anything.</p><div className="hero-buttons"><Link className="button hero-shop-button" href="#featured">Shop Now <span>↗</span></Link></div><div className="hero-note"><span className="dot"/> Smart Choice. Better Life.</div></div><div className="hero-accessory-stage"><div className="accessory-orbit accessory-orbit-one"/><div className="accessory-orbit accessory-orbit-two"/><div className="accessory-tile accessory-headphones"><span>♫</span><small>WIRELESS AUDIO</small></div><div className="accessory-tile accessory-earbuds"><span>◖◗</span><small>EVERYDAY SOUND</small></div><div className="accessory-tile accessory-charger"><span>ϟ</span><small>FAST CHARGING</small></div><div className="accessory-tile accessory-powerbank"><span>▰</span><small>POWER ON THE GO</small></div></div></div></section>}
    <section className="benefits" aria-label="Shopping benefits"><div className="container benefit-grid"><div><b aria-hidden="true">01</b><span><strong>Curated Selection</strong><small>Everyday tech and essentials</small></span></div><div><b aria-hidden="true">02</b><span><strong>Secure Checkout</strong><small>A protected checkout experience</small></span></div><div><b aria-hidden="true">03</b><span><strong>Cash on Delivery</strong><small>Pay when your order arrives</small></span></div><div><b aria-hidden="true">04</b><span><strong>Customer Support</strong><small>Help when you need it</small></span></div></div></section>
    <section id="categories" className="section container home-categories"><div className="section-head"><div><p className="eyebrow">FIND YOUR NEXT FAVOURITE</p><h2>Featured Categories</h2><p className="section-subtitle">Get your desired product from featured category</p></div><span className="section-aside">Explore the essentials</span></div>
      {cats.length ? <div className="category-grid">{cats.map((c) => <Link key={c.id} href={"/?category=" + c.slug + "#featured"} className={`category-card ${category === c.slug ? "category-card-active" : ""} `}><span className="category-thumb">{c.image_url ? <Image src={c.image_url} alt={c.name} width={400} height={400} sizes="(max-width: 640px) 25vw, 12vw" quality={70} loading="lazy"/> : <span className="category-thumb-fallback" aria-hidden="true">{c.name.slice(0, 1).toUpperCase()}</span>}</span><b>{c.name}</b></Link>)}</div> : <div className="empty-state">Categories will appear here once added in Admin.</div>}
      {category && <p className="category-filter-note">Showing: {selectedCategory?.name ?? "Selected category"} · <Link href="/#featured">Clear filter</Link></p>}
    </section>
    {flashSale.length > 0 && <section id="flash-sale" className="section flash-sale-section"><div className="container"><div className="section-head"><div><p className="eyebrow">LIMITED-TIME OFFERS</p><h2>Flash Sale</h2><p className="section-subtitle">Save on selected products while stocks last.</p></div><span className="section-aside">Special prices, while stocks last</span></div><div className="product-grid">{flashSale.map((p) => <ProductCard key={p.id} product={p}/>)}</div></div></section>}
    {!category && featuredPicks.length > 0 && <section className="section container featured-picks-section"><div className="section-head"><div><p className="eyebrow">HANDPICKED FOR YOU</p><h2>Featured Picks</h2><p className="section-subtitle">A few products selected by the RYZORA team.</p></div><Link className="latest-more" href="/shop">Explore all ↗</Link></div><div className="product-grid">{featuredPicks.map((p) => <ProductCard key={p.id} product={p}/>)}</div></section>}
    <section id="featured" className="section section-tint latest-section"><div className="container"><div className="section-head"><div><p className="eyebrow">{selectedCategory ? "CATEGORY COLLECTION" : "JUST ARRIVED"}</p><h2>{selectedCategory?.name ?? "Latest Products"}</h2></div><Link className="latest-more" href="/shop">View all products ↗</Link></div>
      {latestProducts.length ? <div className="product-grid latest-product-grid">{latestProducts.slice(0, 12).map((p) => <ProductCard key={p.id} product={p}/>)}</div> : <div className="empty-state">{selectedCategory ? "No products are listed in this category yet." : "Your RYZORA collection is being prepared. Add products from the Admin Panel to show them here."}</div>}
    </div></section>
    <section className="closing-cta container"><div><p className="eyebrow light">RYZORA · SMART CHOICE</p><h2>Make every choice<br/>a better one.</h2></div><Link href="#featured" className="button button-light">Shop the collection ↗</Link></section>
  </main>;
}
