import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { deleteProduct } from "@/actions/admin";
export default async function ProductsAdmin(){
 const supabase=await createClient();const {data}=await supabase.from("products").select("id,name,sku,price,stock_quantity,is_active").order("created_at",{ascending:false});
 return <><div className="admin-heading"><div><p className="eyebrow">CATALOGUE</p><h1>Products</h1><p>Manage your product collection.</p></div><Link className="button button-dark" href="/admin/products/new">+ Add product</Link></div><div className="admin-panel table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{(data??[]).map(p=><tr key={p.id}><td>{p.name}</td><td>{p.sku||"—"}</td><td>{money(p.price)}</td><td>{p.stock_quantity}</td><td>{p.is_active?"Active":"Hidden"}</td><td className="actions-cell"><Link href={`/admin/products/${p.id}`}>Edit</Link><form action={deleteProduct}><input type="hidden" name="id" value={p.id}/><button className="link-button">Delete</button></form></td></tr>)}</tbody></table>{!data?.length&&<p className="empty-state">No products yet. Add your first product.</p>}</div></>;
}
