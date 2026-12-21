import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { hideProduct } from "@/actions/admin";
import styles from "./products.module.css";

type Search = { q?: string; status?: string };
export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const status = params.status ?? "all";
  const supabase = await createClient();
  let query = supabase.from("products").select("id,name,sku,price,stock_quantity,is_active").order("created_at", { ascending: false }).limit(500);
  if (q) query = query.or(`name.ilike.%${q.replace(/[,%()]/g, " ")}%,sku.ilike.%${q.replace(/[,%()]/g, " ")}%`);
  if (status === "active") query = query.eq("is_active", true);
  if (status === "hidden") query = query.eq("is_active", false);
  const { data, error } = await query;
  return <div className={styles.productsPage}>
    <div className="admin-heading"><div><p className="eyebrow">CATALOGUE</p><h1>Products</h1><p>Manage your product collection.</p></div><Link className="button button-dark" href="/admin/products/new">+ Add product</Link></div>
    <div className={"admin-panel admin-products-toolbar "+styles.toolbar}>
      <form method="get" className="form-row" style={{ alignItems: "end" }}>
        <label style={{ flex: 2 }}>Search products<input name="q" defaultValue={q} placeholder="Product name or SKU" /></label>
        <label style={{ flex: 1 }}>Visibility<select name="status" defaultValue={status}><option value="all">All products</option><option value="active">Active</option><option value="hidden">Hidden</option></select></label>
        <button className="button button-dark" type="submit">Filter</button>
        <Link href="/admin/products">Reset</Link>
      </form>
    </div>
    <div className={"admin-panel table-wrap admin-products-table "+styles.tablePanel}><table><thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {(data ?? []).map(p => <tr key={p.id}><td>{p.name}</td><td><span className="product-sku">{p.sku || "—"}</span></td><td><span className="product-price">{money(p.price)}</span></td><td><span className={`product-stock ${p.stock_quantity === 0 ? "is-out" : p.stock_quantity <= 5 ? "is-low" : ""}`}>{p.stock_quantity === 0 ? "Out of stock" : `${p.stock_quantity} in stock`}</span></td><td><span className={`product-visibility ${p.is_active ? "" : "is-hidden"}`}>{p.is_active ? "Active" : "Hidden"}</span></td><td className="actions-cell"><Link href={`/admin/products/${p.id}`}>Edit</Link>{p.is_active && <form action={hideProduct}><input type="hidden" name="id" value={p.id}/><button className="link-button" type="submit">Hide</button></form>}</td></tr>)}
    </tbody></table>{error ? <p className="empty-state">Could not load products: {error.message}</p> : !data?.length && <p className="empty-state">No products found. Try another search or add a product.</p>}</div>
  </div>;
}
