import Image from "next/image";
import type { Product } from "@/lib/types";
import { money } from "@/lib/types";
import Link from "next/link";
import { ProductSaveActions } from "@/components/product-save-actions";
import { QuickAddToCart } from "@/components/quick-add-to-cart";

export function ProductCard({ product }: { product: Product }) {
  const primaryImage = product.product_images?.find(x => x.is_primary) ?? product.product_images?.[0];
  const image = primaryImage?.image_url;
  const imageAlt = primaryImage?.alt_text?.trim() || `${product.name} product image - RYZORA Bangladesh`;
  const hasDiscount = product.compare_at_price !== null && product.compare_at_price > product.price;
  const discountPercent = hasDiscount
    ? Math.round((1 - product.price / product.compare_at_price!) * 100)
    : 0;

  return (
    <article className="product-card">
      <div className="product-card-media">
        <Link href={`/product/${product.slug}`} className="product-image" aria-label={`View ${product.name}`}>
          {image ? (
            <Image
              src={image}
              alt={imageAlt}
              width={600}
              height={600}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              quality={75}
              loading="lazy"
            />
          ) : <div className="image-placeholder" aria-label="Image unavailable">R</div>}
          {hasDiscount ? (
            <span className="tag sale-tag">{discountPercent}% OFF</span>
          ) : product.is_featured ? <span className="tag">Featured</span> : null}
          {product.stock_quantity <= 0 && <span className="product-unavailable-overlay">Currently unavailable</span>}
        </Link>
        <ProductSaveActions item={{id:product.id,name:product.name,slug:product.slug,price:product.price,compare_at_price:product.compare_at_price,stock_quantity:product.stock_quantity,image:image ?? null,sku:product.sku}}/>
      </div>
      <div className="product-info">
        <p className="eyebrow">{product.sku ?? "RYZORA SELECT"}</p>
        <Link href={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
        <div className="price-row"><b>{money(product.price)}</b>{hasDiscount && <del>{money(product.compare_at_price!)}</del>}</div>
        <span className={product.stock_quantity > 0 ? "stock" : "out-stock"}>{product.stock_quantity > 0 ? "In stock" : "Out of stock"}</span>
        {product.stock_quantity > 0
          ? <><Link className="button order-now-button" href={`/product/${product.slug}`}>VIEW PRODUCT <span aria-hidden="true">→</span></Link><QuickAddToCart product={{id:product.id,name:product.name,price:product.price,slug:product.slug,image:image ?? null}} stockQuantity={product.stock_quantity}/></>
          : <span className="button order-now-button order-now-disabled" aria-disabled="true">OUT OF STOCK</span>}
      </div>
    </article>
  );
}
