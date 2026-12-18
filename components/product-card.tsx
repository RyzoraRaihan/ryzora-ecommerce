import type { Product } from "@/lib/types";
import { money } from "@/lib/types";
import Link from "next/link";

export function ProductCard({ product }: { product: Product }) {
  const image = product.product_images?.find(x => x.is_primary)?.image_url ?? product.product_images?.[0]?.image_url;
  return <article className="product-card">
    <Link href={`/product/${product.slug}`} className="product-image">
      {image ? <img src={image} alt={product.name} /> : <div className="image-placeholder">R</div>}
      {product.compare_at_price !== null && product.compare_at_price > product.price ? <span className="tag sale-tag">Flash Sale</span> : product.is_featured && <span className="tag">Featured</span>}
    </Link>
    <div className="product-info"><p className="eyebrow">{product.sku ?? "RYZORA SELECT"}</p><Link href={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
      <div className="price-row"><b>{money(product.price)}</b>{product.compare_at_price && <del>{money(product.compare_at_price)}</del>}</div>
      <span className={product.stock_quantity > 0 ? "stock" : "out-stock"}>{product.stock_quantity > 0 ? "In stock" : "Out of stock"}</span>
      {product.stock_quantity > 0
        ? <Link className="button order-now-button" style={{ background: "#f07836", color: "#fff", width: "100%", marginTop: 15 }} href={`/product/${product.slug}`}>ORDER NOW <span aria-hidden="true">→</span></Link>
        : <span className="button order-now-button order-now-disabled" style={{ background: "#55565b", color: "#fff", width: "100%", marginTop: 15, cursor: "not-allowed" }} aria-disabled="true">OUT OF STOCK</span>}
    </div>
  </article>;
}
