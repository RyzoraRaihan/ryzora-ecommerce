import { createClient } from "@/lib/supabase/server";
import { saveHomeBanner, deleteHomeBanner } from "@/actions/admin";

export default async function AdminBannersPage() {
  const supabase = await createClient();
  const { data: banners, error } = await supabase.from("home_banners").select("*").order("sort_order").limit(5);
  return <>
    <div className="admin-heading"><div><p className="eyebrow">STOREFRONT DESIGN</p><h1>Hero banners</h1><p>Upload and arrange up to five homepage banners. Changes appear on mobile and desktop.</p></div><span className="status">{banners?.length ?? 0} / 5 banners</span></div>
    {error && <p className="form-error">Banner table is not ready yet. Apply the new home_banners migration in Supabase first.</p>}
    <section className="admin-panel banner-admin-panel">
      <h2>Add a banner</h2>
      <form action={saveHomeBanner} className="admin-form">
        <div className="form-row"><label>Banner title<input name="title" required maxLength={100} placeholder="e.g. Discover the latest iPhone"/></label><label>Position (1–5)<input name="sort_order" type="number" min="0" max="4" defaultValue="0" required/></label></div>
        <label>Subtitle / short message<input name="subtitle" maxLength={160} placeholder="Optional short promotional message"/></label>
        <label>Banner image<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required/><small>Recommended: 1600 × 650 px for desktop; keep important content near the centre for mobile. Max 5 MB.</small></label>
        <label>Click destination<input name="link_url" placeholder="/?category=smartphones or https://example.com"/></label>
        <label className="check-label"><input name="is_active" type="checkbox" defaultChecked/> Active on homepage</label>
        <button className="button button-dark" type="submit" disabled={(banners?.length ?? 0) >= 5}>Add banner</button>
      </form>
    </section>
    <section className="admin-panel banner-list-panel">
      <div className="panel-head"><h2>Current banners</h2><span className="muted">Position 1 appears first</span></div>
      {!banners?.length ? <p className="muted">No banners yet. Upload your first banner above.</p> : <div className="banner-admin-list">{banners.map((banner) => <article className="banner-admin-card" key={banner.id}>
        <img src={banner.image_url} alt={banner.title}/>
        <div className="banner-admin-details"><b>{banner.title}</b><small>Position {banner.sort_order + 1} · {banner.is_active ? "Active" : "Hidden"}</small>{banner.subtitle && <p>{banner.subtitle}</p>}
          <form action={saveHomeBanner} className="banner-edit-form">
            <input type="hidden" name="id" value={banner.id}/><input type="hidden" name="existing_image_url" value={banner.image_url}/>
            <label>Title<input name="title" defaultValue={banner.title} required maxLength={100}/></label>
            <label>Subtitle<input name="subtitle" defaultValue={banner.subtitle ?? ""} maxLength={160}/></label>
            <div className="form-row"><label>Position<input name="sort_order" type="number" min="0" max="4" defaultValue={banner.sort_order}/></label><label>Link<input name="link_url" defaultValue={banner.link_url ?? ""}/></label></div>
            <label>Replace image (optional)<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif"/></label>
            <label className="check-label"><input name="is_active" type="checkbox" defaultChecked={banner.is_active}/> Active</label>
            <button className="button button-dark" type="submit">Save changes</button>
          </form>
          <form action={deleteHomeBanner}><input type="hidden" name="id" value={banner.id}/><button className="link-button banner-delete" type="submit">Delete banner</button></form>
        </div>
      </article>)}</div>}
    </section>
  </>;
}
