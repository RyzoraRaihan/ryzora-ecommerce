import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { saveCoupon, deleteCoupon } from "@/actions/admin";

export default async function CouponsAdmin(){
 const supabase=await createClient();
 const {data,error}=await supabase.from("coupons").select("id,code,description,discount_type,discount_value,minimum_order_amount,maximum_discount,usage_limit,used_count,starts_at,expires_at,is_active").order("created_at",{ascending:false});
 return <><div className="admin-heading"><div><p className="eyebrow">PROMOTIONS</p><h1>Coupons & discounts</h1><p>Create and manage promotional codes for your store.</p></div></div>
 <section className="admin-panel coupon-create"><h2>Create coupon</h2><form action={saveCoupon} className="coupon-form">
 <label>Coupon code<input name="code" placeholder="e.g. RYZORA10" required maxLength={40}/></label>
 <label>Description<input name="description" placeholder="Optional campaign note"/></label>
 <label>Discount type<select name="discount_type" defaultValue="percentage"><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (৳)</option></select></label>
 <label>Discount value<input name="discount_value" type="number" min="0.01" step="0.01" required/></label>
 <label>Minimum order (৳)<input name="minimum_order_amount" type="number" min="0" step="0.01" defaultValue="0"/></label>
 <label>Maximum discount (৳)<input name="maximum_discount" type="number" min="0" step="0.01" placeholder="No limit"/></label>
 <label>Usage limit<input name="usage_limit" type="number" min="1" step="1" placeholder="Unlimited"/></label>
 <label>Starts at<input name="starts_at" type="datetime-local"/></label>
 <label>Expires at<input name="expires_at" type="datetime-local"/></label>
 <label className="coupon-check"><input name="is_active" type="checkbox" defaultChecked/> Active</label>
 <button className="button button-dark" type="submit">Create coupon</button>
 </form></section>
 <section className="admin-panel coupon-list"><div className="panel-head"><h2>Existing coupons</h2><span>{data?.length??0} total</span></div>
 {error?<p className="empty-state">Could not load coupons. Check database access.</p>:!data?.length?<p className="empty-state">No coupons created yet.</p>:<div className="table-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Usage</th><th>Validity</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.map(c=><tr key={c.id}><td><b>{c.code}</b><small>{c.description||"—"}</small></td><td>{c.discount_type==="percentage"?`${c.discount_value}%`:money(Number(c.discount_value))}<small>Min. {money(Number(c.minimum_order_amount))}{c.maximum_discount? ` · Max ${money(Number(c.maximum_discount))}`:""}</small></td><td>{c.used_count}{c.usage_limit? ` / ${c.usage_limit}`:" / ∞"}</td><td><small>{c.starts_at?new Date(c.starts_at).toLocaleDateString("en-BD"):"Now"} – {c.expires_at?new Date(c.expires_at).toLocaleDateString("en-BD"):"No expiry"}</small></td><td><span className="status">{c.is_active?"Active":"Paused"}</span></td><td><form action={deleteCoupon}><input type="hidden" name="id" value={c.id}/><button className="link-button" type="submit">Delete</button></form></td></tr>)}</tbody></table></div>}
 </section></>;
}
