"use client";

import { useState } from "react";
import { addCustomerNote, deleteCustomerNote } from "@/actions/admin";
import styles from "./customer-notes.module.css";

type Note = { id: string; note: string; created_at: string; updated_at: string };

export default function CustomerNotes({ notes, customerUserId, customerPhone, returnPath }: {
  notes: Note[];
  customerUserId: string | null;
  customerPhone: string | null;
  returnPath: string;
}) {
  const [value, setValue] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const filteredNotes = notes.filter((note) => {
    const matchesSearch = note.note.toLowerCase().includes(search.trim().toLowerCase());
    const age = Date.now() - new Date(note.created_at).getTime();
    const matchesPeriod = period === "all" || (period === "7" && age <= 7 * 86400000) || (period === "30" && age <= 30 * 86400000);
    return matchesSearch && matchesPeriod;
  });
  return (
    <section className={styles.notesPanel}>
      <div className={styles.notesHeading}>
        <div><p className="eyebrow">PRIVATE ADMIN RECORD</p><h2>Customer notes</h2><small>Internal notes for service history and follow-up. Not visible to customers.</small></div>
        <span>{notes.length} notes</span>
      </div>
      <form action={addCustomerNote} className={styles.noteForm}>
        <input type="hidden" name="customer_user_id" value={customerUserId ?? ""} />
        <input type="hidden" name="customer_phone" value={customerPhone ?? ""} />
        <input type="hidden" name="return_path" value={returnPath} />
        <label htmlFor="customer-private-note">Add a private note</label>
        <textarea id="customer-private-note" name="note" value={value} onChange={(event) => setValue(event.target.value)} maxLength={2000} minLength={1} required placeholder="Example: Customer prefers evening delivery or requested a product exchange..." />
        <div className={styles.noteFormFooter}><small>{value.trim().length}/2,000 characters</small><button className="button button-dark" type="submit" disabled={!value.trim() || value.trim().length > 2000}>Save note</button></div>
      </form>
      <div className={styles.noteTools}>
        <label>Search notes<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search note contents..." /></label>
        <label>Date added<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label>
        <span>Showing {filteredNotes.length} of {notes.length}</span>
      </div>
      <div className={styles.noteList}>
        {filteredNotes.length ? filteredNotes.map((note) => (
          <article className={styles.noteCard} key={note.id}>
            <div className={styles.noteMeta}><time dateTime={note.created_at}>{new Date(note.created_at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</time><form action={deleteCustomerNote}><input type="hidden" name="id" value={note.id}/><input type="hidden" name="return_path" value={returnPath}/><button type="submit" aria-label="Delete note" onClick={(event) => { if (!window.confirm("Delete this internal customer note?")) event.preventDefault(); }}>Delete</button></form></div>
            <p>{note.note}</p>
            {note.updated_at !== note.created_at && <small>Updated {new Date(note.updated_at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</small>}
          </article>
        )) : <div className={styles.notesEmpty}>{notes.length ? "No notes match this search or date filter." : "No internal notes yet. Add the first note above."}</div>}
      </div>
    </section>
  );
}
