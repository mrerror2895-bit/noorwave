"use client";

import { useState } from "react";

export default function AdminOrdersPage() {
  const [secret, setSecret] = useState("");
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("");

  const loadOrders = async (e) => {
    if (e) e.preventDefault();
    setStatus("...");
    const res = await fetch("/api/admin/approve", {
      headers: { "x-admin-secret": secret }
    });
    const data = await res.json();
    if (!data?.ok) {
      setStatus(data?.reason || "error");
      return;
    }
    setOrders(data.orders || []);
    setStatus(`${(data.orders || []).length} orders`);
  };

  const handleApprove = async (trxId) => {
    setStatus(`Approving ${trxId}...`);
    const res = await fetch("/api/admin/approve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-secret": secret
      },
      body: JSON.stringify({ trxId })
    });
    const data = await res.json();
    if (!data?.ok) {
      setStatus(data?.reason || "failed");
      return;
    }
    setStatus(`${trxId} -> ${data.code}`);
    loadOrders();
  };

  return (
    <main style={{ maxWidth: "520px", margin: "0 auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
      <h1 style={{ fontSize: "18px", margin: 0 }}>NoorWave Orders</h1>

      <form onSubmit={loadOrders} style={{ display: "flex", gap: "8px" }}>
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="ADMIN_SECRET"
          style={{
            flex: 1,
            padding: "10px",
            borderRadius: "10px",
            background: "#061914",
            color: "#eef6f3",
            border: "1px solid rgba(255,255,255,0.2)"
          }}
        />
        <button
          type="submit"
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            background: "#10352b",
            color: "#34d399",
            border: "1px solid #34d399",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Load
        </button>
      </form>

      {status && <div style={{ fontSize: "12px", opacity: 0.85 }}>{status}</div>}

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {orders.map((order) => (
          <div
            key={order.trx_id}
            style={{
              padding: "12px",
              borderRadius: "12px",
              background: "#061914",
              border: "1px solid rgba(255,255,255,0.14)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "8px"
            }}
          >
            <div style={{ fontSize: "13px" }}>
              <strong>{order.trx_id}</strong> ({order.method})
              <div style={{ fontSize: "12px", opacity: 0.75 }}>
                {order.status}
                {order.assigned_code ? ` • ${order.assigned_code}` : ""}
              </div>
            </div>

            {order.status === "pending" && (
              <button
                type="button"
                onClick={() => handleApprove(order.trx_id)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  background: "#34d399",
                  color: "#04110e",
                  border: "none",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Approve
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
