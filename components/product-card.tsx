import Image from "next/image";
import type { Product } from "@/lib/types";
import { money } from "@/lib/types";
import Link from "next/link";
import { ProductSaveActions } from "@/components/product-save-actions";

export function ProductCard({ product }: { product: Product }) {
  const primaryImage = product.product_images?.find(x => x.is_primary) ?? product.product_images?.[0];
  const image = primaryImage?.image_url;
  const imageAlt = primaryImage?.alt_text?.trim() || `${product.name} product image - RYZORA Bangladesh`;
  return <article className="product-card">
    <Link href={`/product/${product.slug}`} className="product-image">
      {image ? <Image src={image} alt={imageAlt} width={600} height={600} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" quality={75} loading="lazy" /> : <div className="image-placeholder">R</div>}
      {product.compare_at_price !== null && product.compare_at_price > product.price ? <span className="tag sale-tag">Flash Sale</span> : product.is_featured && <span className="tag">Featured</span>}
    </Link>
    <ProductSaveActions item={{id:product.id,name:product.name,slug:product.slug,price:product.price,compare_at_price:product.compare_at_price,stock_quantity:product.stock_quantity,image:image ?? null}}/><div className="product-info"><p className="eyebrow">{product.sku ?? "RYZORA SELECT"}</p><Link href={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
      <div className="price-row"><b>{money(product.price)}</b>{product.compare_at_price && <del>{money(product.compare_at_price)}</del>}</div>
      <span className={product.stock_quantity > 0 ? "stock" : "out-stock"}>{product.stock_quantity > 0 ? "In stock" : "Out of stock"}</span>
      {product.stock_quantity > 0
        ? <Link className="button order-now-button" style={{ background: "#f07836", color: "#fff", width: "100%", marginTop: 15 }} href={`/product/${product.slug}`}>ORDER NOW <span aria-hidden="true">→</span></Link>
        : <span className="button order-now-button order-now-disabled" style={{ background: "#55565b", color: "#fff", width: "100%", marginTop: 15, cursor: "not-allowed" }} aria-disabled="true">OUT OF STOCK</span>}
    </div>
  </article>;
}
