import { createClient } from "@/lib/supabase/server";
import { saveCategory, deleteCategory } from "@/actions/admin";

export default async function CategoriesAdmin() {
  const supabase = await createClient();
  const { data: categories, error } = await supabase.from("categories").select("id,name,slug,description,image_url,sort_order,is_active").order("sort_order").order("name");
  return <>
    <div className="admin-heading"><div><p className="eyebrow">STORE STRUCTURE</p><h1>Categories</h1><p>Create and organise the collections shown on your storefront.</p></div></div>
    <div className="category-admin-grid">
      <section className="admin-panel form-panel"><h2>Add category</h2><form action={saveCategory} className="admin-form" encType="multipart/form-data">
        <label>Category name<input name="name" required maxLength={80}/></label>
        <label>URL slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="mobile-phones"/></label>
        <label>Description<textarea name="description" rows={3}/></label>\n        <label>Category image (max 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif"/></label>
        <label>Display order<input name="sort_order" type="number" min="0" step="1" defaultValue="0"/></label>
        <label className="check-label"><input type="checkbox" name="is_active" defaultChecked/> Visible on storefront</label>
        <button className="button button-dark">Create category</button>
      </form></section>
      <section className="category-admin-list"><h2>Existing categories</h2>
        {error ? <p className="empty-state" role="alert">Categories could not be loaded: {error.message}</p> : (categories ?? []).map((category) => <article className="admin-panel category-admin-card" key={category.id}>
          <form action={saveCategory} className="admin-form" encType="multipart/form-data">
            <input type="hidden" name="id" value={category.id}/>
            <label>Name<input name="name" required defaultValue={category.name}/></label>
            <label>URL slug<input name="slug" required defaultValue={category.slug}/></label>
            <label>Description<textarea name="description" rows={2} defaultValue={category.description ?? ""}/></label>\n            <label>Replace category image (max 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif"/></label>\n            {category.image_url && <img src={category.image_url} alt={category.name} style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 8 }}/>}
            <div className="form-row"><label>Display order<input name="sort_order" type="number" min="0" step="1" defaultValue={category.sort_order}/></label><label className="check-label"><input type="checkbox" name="is_active" defaultChecked={category.is_active}/> Active</label></div>
            <div className="category-actions"><button className="mini-button">Save changes</button></div>
          </form>
          <form action={deleteCategory}><input type="hidden" name="id" value={category.id}/><button className="link-button">Delete category</button></form>
        </article>)}
        {!categories?.length && <p className="empty-state">No categories created yet.</p>}
      </section>
    </div>
  </>;
}
