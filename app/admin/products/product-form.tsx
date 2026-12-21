import { saveProduct } from "@/actions/admin";
import styles from "./products.module.css";

type P = {
  id?: string;
  name?: string;
  slug?: string;
  sku?: string | null;
  price?: number;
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
      <input type="hidden" name="id" value={product?.id ?? ""} />\n      <div className="editor-intro"><span aria-hidden="true">✦</span><div><b>{product?.id ? "Update product information" : "Create a new product"}</b><small>Keep product details, pricing and stock accurate for your storefront customers.</small></div></div>
      <label>Product name<input name="name" required defaultValue={product?.name} /></label>
      <label>URL slug<input name="slug" required defaultValue={product?.slug} /></label>
      <label>Category<select name="category_id" defaultValue={product?.category_id ?? ""}><option value="">Uncategorised</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <div className="form-row">
        <label>Sale price (BDT)<input name="price" type="number" min="0" step="0.01" required defaultValue={product?.price ?? 0} /></label>
        <label>Stock quantity<input name="stock_quantity" type="number" min="0" step="1" required defaultValue={product?.stock_quantity ?? 0} /></label>
      </div>
      <div className="form-row">
        <label>Compare-at price (BDT)<input name="compare_at_price" type="number" min="0" step="0.01" defaultValue={product?.compare_at_price ?? ""} placeholder="Optional — higher than sale price" /></label>
        <label>SKU<input name="sku" defaultValue={product?.sku ?? ""} /></label>
      </div>
      <label>Product image (max 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /></label>
      <label>Short description<textarea name="short_description" defaultValue={product?.short_description ?? ""} /></label>
      <label>Full description<textarea name="description" rows={5} defaultValue={product?.description ?? ""} /></label>
      <label className="check-label"><input type="checkbox" name="is_active" defaultChecked={product?.is_active ?? true} /> Visible in storefront</label>
      <label className="check-label"><input type="checkbox" name="is_featured" defaultChecked={product?.is_featured ?? false} /> Featured product</label>
      <button className="button button-dark">Save product</button>
    </form>
  );
}
