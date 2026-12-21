import { saveProduct } from "@/actions/admin";
import styles from "./products.module.css";

type P = {
  id?: string;
  name?: string;
  slug?: string;
  sku?: string | null;
  price?: number;
  cost_price?: number | null;
  compare_at_price?: number | null;
  stock_quantity?: number;
  category_id?: string | null;
  short_description?: string | null;
  description?: string | null;
  is_active?: boolean;
  is_featured?: boolean;
};
type CategoryOption = { id: string; name: string };

export function ProductForm({ product, categories = [] }: { product?: P; categories?: CategoryOption[] }) {
  return (
    <form action={saveProduct} className={"admin-form "+styles.productForm}>
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <div className="editor-intro"><span aria-hidden="true">✦</span><div><b>{product?.id ? "Update product information" : "Create a new product"}</b><small>Keep product details, pricing and stock accurate for your storefront customers.</small></div></div>

      <section className="product-section">
        <div className="section-heading"><span>01</span><div><b>Product information</b><small>Identity, category and customer-facing descriptions</small></div></div>
        <label>Product name<input name="name" required defaultValue={product?.name} placeholder="e.g. Wireless Bluetooth Speaker" /></label>
        <label>URL slug<input name="slug" required defaultValue={product?.slug} placeholder="wireless-bluetooth-speaker" /><small className="field-hint">Used in the product page URL. Keep it short and readable.</small></label>
        <label>Category<select name="category_id" defaultValue={product?.category_id ?? ""}><option value="">Uncategorised</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>Short description<textarea name="short_description" defaultValue={product?.short_description ?? ""} placeholder="A concise summary shown near the product title." rows={2} /></label>
        <label>Full description<textarea name="description" rows={5} defaultValue={product?.description ?? ""} placeholder="Describe key features, specifications and what customers should know." /></label>
      </section>

      <section className="product-section">
        <div className="section-heading"><span>02</span><div><b>Pricing & inventory</b><small>Set the selling price and available stock</small></div></div>
        <div className="form-row">
          <label>Sale price (BDT)<input name="price" type="number" min="0" step="0.01" required defaultValue={product?.price ?? 0} placeholder="0.00" /></label>
          <label>Product cost (BDT)<input name="cost_price" type="number" min="0" step="0.01" defaultValue={product?.cost_price ?? ""} placeholder="Enter purchase cost" /><small className="field-hint">Private admin-only cost used for future gross-profit reporting. Leave blank if unknown.</small></label>
          <label>Compare-at price (BDT)<input name="compare_at_price" type="number" min="0" step="0.01" defaultValue={product?.compare_at_price ?? ""} placeholder="Optional" /><small className="field-hint">Original price shown for discount comparison.</small></label>
        </div>
        <div className="form-row">
          <label>Stock quantity<input name="stock_quantity" type="number" min="0" step="1" required defaultValue={product?.stock_quantity ?? 0} /></label>
          <label>SKU<input name="sku" defaultValue={product?.sku ?? ""} placeholder="Optional product code" /></label>
        </div>
      </section>

      <section className="product-section">
        <div className="section-heading"><span>03</span><div><b>Product image</b><small>Upload the main image used on the storefront</small></div></div>
        <label>Product image<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /><small className="field-hint">JPG, PNG, WebP or AVIF · Maximum file size 5 MB. Leave empty to keep the current image when editing.</small></label>
      </section>

      <section className="product-section">
        <div className="section-heading"><span>04</span><div><b>Storefront visibility</b><small>Choose how this product appears to customers</small></div></div>
        <div className="visibility-options">
          <label className="check-label"><input type="checkbox" name="is_active" defaultChecked={product?.is_active ?? true} /><span><b>Visible in storefront</b><small>Customers can discover and purchase this product.</small></span></label>
          <label className="check-label"><input type="checkbox" name="is_featured" defaultChecked={product?.is_featured ?? false} /><span><b>Featured product</b><small>Highlight this product in featured collections.</small></span></label>
        </div>
      </section>
      <div className="form-actions"><button className="button button-dark" type="submit">{product?.id ? "Save product changes" : "Create product"}</button><small>Review the details before saving.</small></div>
    </form>
  );
}
