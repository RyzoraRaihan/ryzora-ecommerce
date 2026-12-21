import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money, type Product } from "@/lib/types";
import { AddToCart } from "./purchase";
import { ProductGallery } from "./product-gallery";
import { ProductSaveActions } from "@/components/product-save-actions";

const siteUrl = "https://ryzorabd.com";

async function getProduct(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("products")
    .select("*,product_images(image_url,alt_text,is_primary)")
    .eq("slug", slug).eq("is_active", true).maybeSingle();
  return data as Product | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false, follow: false } };
  const rawDescription = product.short_description || product.description || `Shop ${product.name} online in Bangladesh at RYZORA.`;
  const description = rawDescription.replace(/\s+/g, " ").trim().slice(0, 155);
  const primaryImage = product.product_images?.find((item) => item.is_primary) ?? product.product_images?.[0];
  const image = primaryImage?.image_url;
  const imageAlt = primaryImage?.alt_text?.trim() || `${product.name} product image - RYZORA Bangladesh`;
  const title = `${product.name} Price in Bangladesh | RYZORA`;
  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      title,
      description,
      url: `${siteUrl}/product/${product.slug}`,
      ...(image ? { images: [{ url: image, alt: imageAlt }] } : {})
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
  };
}

export default async function ProductPage({ params }: { params: Promise<{slug:string}> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const primaryImage = product.product_images?.find((item) => item.is_primary) ?? product.product_images?.[0];
  const image = primaryImage?.image_url;
  const imageAlt = primaryImage?.alt_text?.trim() || `${product.name} product image - RYZORA Bangladesh`;
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.short_description || product.description || `Shop ${product.name} at RYZORA Bangladesh.`,
    sku: product.sku || undefined,
    image: image ? [image] : undefined,
    brand: { "@type": "Brand", name: "RYZORA" },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/product/${product.slug}`,
      priceCurrency: "BDT",
      price: Number(product.price).toFixed(2),
      availability: product.stock_quantity > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition"
    }
  };
  return <main className="container detail-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, "\\u003c") }} />
    <ProductGallery images={product.product_images ?? []} productName={product.name} />
    <div className="detail-copy"><p className="eyebrow">RYZORA COLLECTION</p><h1>{product.name}</h1><ProductSaveActions item={{id:product.id,name:product.name,slug:product.slug,price:product.price,compare_at_price:product.compare_at_price,stock_quantity:product.stock_quantity,image:image ?? null,sku:product.sku}}/><div className="detail-price-panel"><div className="detail-price-row"><p className="detail-price">{money(product.price)}</p>{product.compare_at_price && product.compare_at_price > product.price && <><del>{money(product.compare_at_price)}</del><span className="tag sale-tag">-{Math.round((1-product.price/product.compare_at_price)*100)}%</span></>}</div>{product.compare_at_price && product.compare_at_price > product.price && <p className="detail-saving">You save {money(product.compare_at_price-product.price)} on this product</p>}</div><p>{product.short_description || product.description || "A quality pick from RYZORA."}</p><div className={product.stock_quantity>0?"detail-stock-state is-available":"detail-stock-state is-unavailable"}><span aria-hidden="true"/><strong>{product.stock_quantity>0?"In stock":"Currently unavailable"}</strong>{product.stock_quantity>0 && <small>{product.stock_quantity} available</small>}</div><AddToCart product={{id:product.id,name:product.name,price:product.price,slug:product.slug,image:image ?? null}} disabled={product.stock_quantity<1} stockQuantity={product.stock_quantity}/><div className="product-assurances"><div><span aria-hidden="true">✓</span><p><strong>Cash on Delivery</strong><small>Pay when your order arrives</small></p></div><div><span aria-hidden="true">↗</span><p><strong>Free Delivery ৳1,000+</strong><small>Eligible orders across Bangladesh</small></p></div><div><span aria-hidden="true">↺</span><p><strong>Shopping Support</strong><small><a href="/policies">Read our policies</a></small></p></div></div><div className="detail-description"><h2>Product details</h2><p>{product.description || product.short_description || "Product details will be updated soon."}</p><div className="product-meta-list">{product.sku && <div><span>Product SKU</span><strong>{product.sku}</strong></div>}<div><span>Availability</span><strong>{product.stock_quantity>0?"Available":"Out of stock"}</strong></div></div></div><section className="product-help" aria-labelledby="product-help-title"><p className="eyebrow">NEED TO KNOW</p><h2 id="product-help-title">Shopping information</h2><details><summary>Can I pay when my order arrives?</summary><p>Yes. Cash on Delivery is available for eligible orders.</p></details><details><summary>Is delivery free?</summary><p>Delivery is free when your order subtotal is ৳1,000 or more. Below ৳1,000, delivery is ৳100 in Dhaka and ৳130 outside Dhaka.</p></details><details><summary>Where can I read the return and warranty policy?</summary><p>Check the <a href="/policies#returns">returns policy</a> and product-specific information before ordering.</p></details><details><summary>Need help before ordering?</summary><p>Contact RYZORA support on <a href="https://wa.me/8801886996632" target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p></details></section></div>
  </main>;
}
