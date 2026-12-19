import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money, type Product } from "@/lib/types";
import { AddToCart } from "./purchase";
export default async function ProductPage({ params }: { params: Promise<{slug:string}> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("*,product_images(image_url,alt_text,is_primary)").eq("slug",slug).eq("is_active",true).single();
  if (!data) notFound();
  const product = data as Product;
  const image = product.product_images?.find((item) => item.is_primary)?.image_url ?? product.product_images?.[0]?.image_url;
  return <main className="container detail-page"><div className="detail-image">{image ? <img src={image} alt={product.name}/> : <div className="image-placeholder">R</div>}</div><div className="detail-copy"><p className="eyebrow">RYZORA COLLECTION</p><h1>{product.name}</h1><div className="detail-price-row"><p className="detail-price">{money(product.price)}</p>{product.compare_at_price && product.compare_at_price > product.price && <><del>{money(product.compare_at_price)}</del><span className="tag sale-tag">Flash Sale</span></>}</div><p>{product.short_description || product.description || "A quality pick from RYZORA."}</p><p className={product.stock_quantity>0?"stock":"out-stock"}>{product.stock_quantity>0?`${product.stock_quantity} available`:"Currently unavailable"}</p><AddToCart product={{id:product.id,name:product.name,price:product.price,slug:product.slug}} disabled={product.stock_quantity<1}/><div className="detail-description">{product.description}</div></div></main>;
}
