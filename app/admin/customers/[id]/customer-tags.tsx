"use client";

import { addCustomerTag, deleteCustomerTag } from "@/actions/admin";
import styles from "./customer-tags.module.css";

type Tag = { id: string; tag: "VIP" | "PRIORITY" | "FOLLOW_UP" | "WHOLESALE"; created_at: string };
const labels: Record<Tag["tag"], string> = {
  VIP: "VIP",
  PRIORITY: "Priority",
  FOLLOW_UP: "Follow-up",
  WHOLESALE: "Wholesale"
};

export default function CustomerTags({ tags, customerUserId, customerPhone, returnPath }: {
  tags: Tag[];
  customerUserId: string | null;
  customerPhone: string | null;
  returnPath: string;
}) {
  const assigned = new Set(tags.map((tag) => tag.tag));
  const available = (Object.keys(labels) as Tag["tag"][]).filter((tag) => !assigned.has(tag));
  return (
    <section className={styles.tagsPanel}>
      <div className={styles.tagsHeading}>
        <div><p className="eyebrow">CUSTOMER SEGMENTATION</p><h2>Customer tags</h2><small>Manual labels for service priority and customer groups.</small></div>
        <span>{tags.length} assigned</span>
      </div>
      <div className={styles.tagList}>
        {tags.length ? tags.map((item) => (
          <div className={styles.tagChip} key={item.id}>
            <span>{labels[item.tag]}</span>
            <form action={deleteCustomerTag}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="return_path" value={returnPath} />
              <button type="submit" aria-label={`Remove ${labels[item.tag]} tag`} onClick={(event) => { if (!window.confirm(`Remove the ${labels[item.tag]} tag from this customer?`)) event.preventDefault(); }}>×</button>
            </form>
          </div>
        )) : <p className={styles.emptyTags}>No manual tags assigned yet.</p>}
      </div>
      <form action={addCustomerTag} className={styles.addTagForm}>
        <input type="hidden" name="customer_user_id" value={customerUserId ?? ""} />
        <input type="hidden" name="customer_phone" value={customerPhone ?? ""} />
        <input type="hidden" name="return_path" value={returnPath} />
        <label htmlFor="customer-tag-select">Add a tag</label>
        <select id="customer-tag-select" name="tag" defaultValue="" required disabled={!available.length}>
          <option value="" disabled>{available.length ? "Choose customer tag" : "All tags assigned"}</option>
          {available.map((tag) => <option value={tag} key={tag}>{labels[tag]}</option>)}
        </select>
        <button className="button button-dark" type="submit" disabled={!available.length}>Add tag</button>
      </form>
      <p className={styles.tagFootnote}>Manual tags do not change the automatic VIP calculation or customer purchase records.</p>
    </section>
  );
}
