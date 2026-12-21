import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money, type Product } from "@/lib/types";
import { AddToCart } from "./purchase";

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
    <div className="detail-image">{image ? <Image src={image} alt={imageAlt} width={1200} height={1200} sizes="(max-width: 900px) 100vw, 50vw" quality={82} priority /> : <div className="image-placeholder">R</div>}</div>
    <div className="detail-copy"><p className="eyebrow">RYZORA COLLECTION</p><h1>{product.name}</h1><div className="detail-price-row"><p className="detail-price">{money(product.price)}</p>{product.compare_at_price && product.compare_at_price > product.price && <><del>{money(product.compare_at_price)}</del><span className="tag sale-tag">Flash Sale</span></>}</div><p>{product.short_description || product.description || "A quality pick from RYZORA."}</p><p className={product.stock_quantity>0?"stock":"out-stock"}>{product.stock_quantity>0?`${product.stock_quantity} available`:"Currently unavailable"}</p><AddToCart product={{id:product.id,name:product.name,price:product.price,slug:product.slug}} disabled={product.stock_quantity<1}/><div className="detail-description">{product.description}</div></div>
  </main>;
}
