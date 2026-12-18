"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/auth/login");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(role?.role!=="admin") redirect("/");
 return supabase;
}
export async function saveProduct(formData:FormData) {
 const supabase=await requireAdmin();
 const id=String(formData.get("id")||"");
 const name=String(formData.get("name")||"").trim();
 const slug=String(formData.get("slug")||"").trim().toLowerCase();
 const price=Number(formData.get("price"));
 const stock=Number(formData.get("stock_quantity"));
 const compareAtRaw=String(formData.get("compare_at_price")||"").trim();
 const compareAtPrice=compareAtRaw?Number(compareAtRaw):null;
 if(!name||!slug||!Number.isFinite(price)||price<0||!Number.isInteger(stock)||stock<0||(compareAtPrice!==null&&(!Number.isFinite(compareAtPrice)||compareAtPrice<=price))) throw new Error("Please check product details. Compare-at price must be greater than the sale price.");
 const payload={name,slug,price,compare_at_price:compareAtPrice,stock_quantity:stock,sku:String(formData.get("sku")||"")||null,short_description:String(formData.get("short_description")||"")||null,description:String(formData.get("description")||"")||null,is_active:formData.get("is_active")==="on",is_featured:formData.get("is_featured")==="on"};
 let productId=id;
 if(id) {
   const result=await supabase.from("products").update(payload).eq("id",id).select("id").single();
   if(result.error) throw new Error(result.error.message);
   productId=result.data.id;
 } else {
   const result=await supabase.from("products").insert(payload).select("id").single();
   if(result.error) throw new Error(result.error.message);
   productId=result.data.id;
 }
 const image=formData.get("image");
 if(image instanceof File && image.size>0) {
   if(image.size>5*1024*1024 || !["image/jpeg","image/png","image/webp","image/avif"].includes(image.type)) throw new Error("Image must be JPEG, PNG, WebP or AVIF and no larger than 5 MB.");
   const ext=image.name.split(".").pop()?.toLowerCase()||"jpg";
   const path=`${productId}/${crypto.randomUUID()}.${ext}`;
   const {error:uploadError}=await supabase.storage.from("product-images").upload(path,image,{contentType:image.type,upsert:false});
   if(uploadError) throw new Error(uploadError.message);
   const {data:{publicUrl}}=supabase.storage.from("product-images").getPublicUrl(path);
   const {error:imageError}=await supabase.from("product_images").insert({product_id:productId,image_url:publicUrl,alt_text:name,is_primary:true,sort_order:0});
   if(imageError) throw new Error(imageError.message);
 }
 revalidatePath("/");revalidatePath("/admin/products");redirect("/admin/products");
}
export async function deleteProduct(formData:FormData) {
 const supabase=await requireAdmin();const id=String(formData.get("id")||"");
 const {error}=await supabase.from("products").delete().eq("id",id);
 if(error) throw new Error(error.message);
 revalidatePath("/");revalidatePath("/admin/products");redirect("/admin/products");
}
export async function updateOrderStatus(formData:FormData) {
 const supabase=await requireAdmin();const id=String(formData.get("id")||"");const status=String(formData.get("status")||"");
 const allowed=["pending","confirmed","processing","shipped","delivered","cancelled"];
 if(!allowed.includes(status)) throw new Error("Invalid order status.");
 const {error}=await supabase.from("orders").update({status}).eq("id",id);
 if(error) throw new Error(error.message);
 revalidatePath("/admin/orders");redirect("/admin/orders");
}
