"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/types";

export default function AdminSettingsPage() {
  const [insideDhaka, setInsideDhaka] = useState("100");
  const [outsideDhaka, setOutsideDhaka] = useState("130");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.from("store_settings").select("inside_dhaka_delivery_fee,outside_dhaka_delivery_fee").eq("id", 1).single()
      .then(({ data, error: loadError }) => {
        if (loadError) { setMessage("Could not load delivery settings. Please refresh and try again."); setError(true); }
        else if (data) {
          setInsideDhaka(String(data.inside_dhaka_delivery_fee));
          setOutsideDhaka(String(data.outside_dhaka_delivery_fee));
        }
        setLoading(false);
      });
  }, []);

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inside = Number(insideDhaka);
    const outside = Number(outsideDhaka);
    if (!Number.isFinite(inside) || !Number.isFinite(outside) || inside < 0 || outside < 0) {
      setMessage("Enter valid delivery charges (zero or higher)."); setError(true); return;
    }
    setSaving(true); setMessage(""); setError(false);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: saveError } = await supabase.from("store_settings").update({
      inside_dhaka_delivery_fee: inside, outside_dhaka_delivery_fee: outside,
      updated_at: new Date().toISOString(), updated_by: user?.id ?? null
    }).eq("id", 1);
    setSaving(false);
    if (saveError) { setMessage("Could not save. Please confirm you are signed in as an administrator."); setError(true); return; }
    setMessage("Delivery charges saved successfully. New orders will use these rates.");
  }

  return (
    <>
      <div className="admin-heading"><div><p className="eyebrow">STORE CONFIGURATION</p><h1>Store settings</h1><p>Manage delivery charges applied automatically at checkout.</p></div></div>
      <section className="admin-panel" style={{ maxWidth: 760, padding: 24 }}>
        <div className="panel-head"><h2>Delivery charges</h2><span className="status">BDT · ৳</span></div>
        <form onSubmit={saveSettings} style={{ display: "grid", gap: 18, maxWidth: 520 }}>
          <label style={{ display: "grid", gap: 8, fontWeight: 650 }}>Inside Dhaka (৳)
            <input aria-label="Inside Dhaka delivery charge" type="number" min="0" step="1" required value={insideDhaka} onChange={event => setInsideDhaka(event.target.value)} style={{ width: "100%", padding: 13, border: "1px solid #dedede", borderRadius: 8, background: "#fff", color: "#171717" }} />
            <small style={{ color: "#777", fontWeight: 400 }}>Applied when the customer enters Dhaka as the district.</small>
          </label>
          <label style={{ display: "grid", gap: 8, fontWeight: 650 }}>Outside Dhaka (৳)
            <input aria-label="Outside Dhaka delivery charge" type="number" min="0" step="1" required value={outsideDhaka} onChange={event => setOutsideDhaka(event.target.value)} style={{ width: "100%", padding: 13, border: "1px solid #dedede", borderRadius: 8, background: "#fff", color: "#171717" }} />
            <small style={{ color: "#777", fontWeight: 400 }}>Applied to all other districts.</small>
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button className="button button-dark" type="submit" disabled={loading || saving}>{saving ? "Saving…" : "Save delivery charges"}</button>
            <span style={{ color: "#777", fontSize: 12 }}>Current: Dhaka {money(Number(insideDhaka) || 0)} · Outside {money(Number(outsideDhaka) || 0)}</span>
          </div>
          {message && <p role="status" style={{ color: error ? "#b42318" : "#26734d", margin: 0 }}>{message}</p>}
        </form>
      </section>
    </>
  );
}
