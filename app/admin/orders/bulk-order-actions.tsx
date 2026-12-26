"use client";

import { useState, type FormEvent } from "react";
import { bulkUpdateOrderStatus } from "@/actions/admin";

type OrderOption = { id: string; order_number: string; recipient: string; status: string };
const statuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const transitions: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default function BulkOrderActions({ orders }: { orders: OrderOption[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [status, setStatus] = useState("processing");
  const selectedOrders = orders.filter((order) => selected.includes(order.id));
  const eligibleStatuses = selected.length
    ? statuses.filter((target) => selectedOrders.length === selected.length && selectedOrders.every(
        (order) => order.status === target || transitions[order.status]?.includes(target)
      ))
    : statuses;
  const effectiveStatus = eligibleStatuses.includes(status) ? status : eligibleStatuses[0] ?? "";
  const allSelected = orders.length > 0 && orders.every((order) => selected.includes(order.id));

  function toggleAll() {
    setSelected(allSelected ? [] : orders.map((order) => order.id));
  }

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function confirmBulkUpdate(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Change the fulfilment status of ${selected.length} selected order(s) to "${effectiveStatus}"? Payment status will not change.`)) {
      event.preventDefault();
    }
  }

  return (
    <section className="admin-panel bulk-order-panel" aria-labelledby="bulk-order-title">
      <div className="bulk-order-head">
        <div>
          <p className="eyebrow">BATCH OPERATIONS</p>
          <h2 id="bulk-order-title">Bulk order update</h2>
          <p>Select filtered orders and apply one fulfilment status to all selected orders.</p>
        </div>
        <span className="bulk-selected-count" aria-live="polite">{selected.length} selected</span>
      </div>
      <div className="bulk-order-list">
        <label className="bulk-select-all">
          <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={!orders.length} />
          Select all {orders.length} filtered orders
        </label>
        {orders.map((order) => (
          <label className="bulk-order-item" key={order.id}>
            <input type="checkbox" checked={selected.includes(order.id)} onChange={() => toggle(order.id)} />
            <span><b>{order.order_number}</b><small>{order.recipient} · Current: {order.status}</small></span>
          </label>
        ))}
        {!orders.length && <p className="empty-state">No orders available for bulk update.</p>}
      </div>
      <form action={bulkUpdateOrderStatus} className="bulk-order-form" onSubmit={confirmBulkUpdate}>
        {selected.map((id) => <input key={id} type="hidden" name="ids" value={id} />)}
        <label>
          New fulfilment status
          <select name="status" value={effectiveStatus} onChange={(event) => setStatus(event.target.value)} disabled={!eligibleStatuses.length}>
            {eligibleStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <button className="button button-dark" type="submit" disabled={!selected.length || !eligibleStatuses.length}>
          Update {selected.length || ""} selected orders
        </button>
        <button className="mini-button" type="button" onClick={() => setSelected([])} disabled={!selected.length}>
          Clear selection
        </button>
      </form>
      <p className="bulk-order-note">{selected.length && !eligibleStatuses.length ? "The selected orders have no common valid next status. Select a compatible group of orders." : "Only statuses valid for every selected order are available. A confirmation is required before changes are submitted. Payment status is not changed."}</p>
    </section>
  );
}
