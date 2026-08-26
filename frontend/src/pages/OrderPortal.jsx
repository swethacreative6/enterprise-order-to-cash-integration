import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "../lib/api";
import StatusBadge from "../components/StatusBadge";
import { Plus, Trash2 } from "lucide-react";

const FAIL_MODES = [
  { label: "— none —", value: "" },
  { label: "HTTP 400", value: "400" },
  { label: "HTTP 401", value: "401" },
  { label: "HTTP 429", value: "429" },
  { label: "HTTP 500", value: "500" },
  { label: "Timeout", value: "timeout" },
];

const OrderPortal = () => {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({
    customerId: "CUST-1001",
    email: "john@example.com",
    items: [{ sku: "LAPTOP-001", quantity: 2, price: 1200 }],
    shippingAddress: { country: "US", state: "TX" },
  });
  const [sim, setSim] = useState({ simulateCrm: "", simulateErp: "", simulateWarehouse: "" });
  const [idem, setIdem] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.customers().then((r) => setCustomers(r.data));
  }, []);

  const updateItem = (i, patch) => {
    const items = [...form.items];
    items[i] = { ...items[i], ...patch };
    setForm({ ...form, items });
  };

  const submit = async () => {
    setBusy(true);
    setResult(null);
    try {
      const payload = {
        ...form,
        items: form.items.map((it) => ({ sku: it.sku, quantity: Number(it.quantity), price: Number(it.price) })),
      };
      const cleanSim = Object.fromEntries(Object.entries(sim).filter(([, v]) => v));
      const r = await api.submitOrder(payload, { idempotencyKey: idem || undefined, sim: cleanSim });
      setResult(r.data);
      toast[r.data.status === "SUCCESS" ? "success" : "error"](
        `Order ${r.data.status} · ${r.data.correlationId || ""}`
      );
    } catch (e) {
      const err = e?.response?.data || { status: "ERROR", error: e.message };
      setResult(err);
      toast.error(err.status || "Error");
    }
    setBusy(false);
  };

  return (
    <div className="p-10 max-w-[1200px] mx-auto" data-testid="order-portal-page">
      <div className="border-b border-[#27272A] pb-5 mb-8">
        <h1 className="font-display font-black text-3xl">Customer Order Portal</h1>
        <div className="font-mono text-[11px] text-[#71717A] mt-1">POST /api/orders · source system</div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#27272A] p-6 space-y-5">
          <Field label="Customer">
            <select
              value={form.customerId}
              onChange={(e) => {
                const c = customers.find((x) => x.customerId === e.target.value);
                setForm({ ...form, customerId: e.target.value, email: c?.email || form.email });
              }}
              className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
              data-testid="input-customer"
            >
              {customers.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.customerId} · {c.name} · {c.tier}
                </option>
              ))}
              <option value="CUST-9999">CUST-9999 (unknown → CRM 404)</option>
            </select>
          </Field>
          <Field label="Email">
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
              data-testid="input-email"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Country">
              <input
                value={form.shippingAddress.country}
                onChange={(e) => setForm({ ...form, shippingAddress: { ...form.shippingAddress, country: e.target.value } })}
                className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
                data-testid="input-country"
              />
            </Field>
            <Field label="State">
              <input
                value={form.shippingAddress.state}
                onChange={(e) => setForm({ ...form, shippingAddress: { ...form.shippingAddress, state: e.target.value } })}
                className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
                data-testid="input-state"
              />
            </Field>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-mono text-[10px] uppercase text-[#71717A]">Items</label>
              <button
                onClick={() => setForm({ ...form, items: [...form.items, { sku: "", quantity: 1, price: 0 }] })}
                className="text-[#F97316] hover:text-[#EA580C] text-xs flex items-center gap-1"
                data-testid="add-item"
              >
                <Plus size={12} /> add
              </button>
            </div>
            <div className="space-y-2">
              {form.items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr,80px,90px,32px] gap-2">
                  <input
                    value={it.sku}
                    onChange={(e) => updateItem(i, { sku: e.target.value })}
                    placeholder="SKU"
                    className="bg-[#0A0A0B] border border-[#27272A] px-2 py-1.5 font-mono text-xs"
                    data-testid={`item-sku-${i}`}
                  />
                  <input
                    type="number"
                    value={it.quantity}
                    onChange={(e) => updateItem(i, { quantity: e.target.value })}
                    className="bg-[#0A0A0B] border border-[#27272A] px-2 py-1.5 font-mono text-xs"
                    data-testid={`item-qty-${i}`}
                  />
                  <input
                    type="number"
                    value={it.price}
                    onChange={(e) => updateItem(i, { price: e.target.value })}
                    className="bg-[#0A0A0B] border border-[#27272A] px-2 py-1.5 font-mono text-xs"
                    data-testid={`item-price-${i}`}
                  />
                  <button
                    onClick={() => setForm({ ...form, items: form.items.filter((_, x) => x !== i) })}
                    className="text-[#71717A] hover:text-red-400"
                    data-testid={`item-remove-${i}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="border border-[#27272A] p-6 space-y-4">
            <div className="font-mono text-[10px] uppercase text-[#71717A]">Failure Injection · per-request</div>
            {["simulateCrm", "simulateErp", "simulateWarehouse"].map((key) => (
              <Field key={key} label={key.replace("simulate", "Simulate ").toUpperCase()}>
                <select
                  value={sim[key]}
                  onChange={(e) => setSim({ ...sim, [key]: e.target.value })}
                  className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
                  data-testid={`sim-${key}`}
                >
                  {FAIL_MODES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
            <Field label="Idempotency-Key (optional)">
              <input
                value={idem}
                onChange={(e) => setIdem(e.target.value)}
                placeholder="idem-abc-123"
                className="w-full bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
                data-testid="input-idempotency"
              />
            </Field>
          </div>

          <button
            disabled={busy}
            onClick={submit}
            className="w-full py-3 bg-[#F97316] hover:bg-[#EA580C] disabled:bg-[#F97316]/40 text-black font-mono text-sm font-medium transition-colors"
            data-testid="submit-order-button"
          >
            {busy ? "PROCESSING…" : "POST /api/orders"}
          </button>

          {result && (
            <div className="border border-[#27272A] p-4" data-testid="order-result">
              <div className="flex items-center gap-2 mb-3">
                <StatusBadge status={result.status} />
                {result.correlationId && (
                  <span className="font-mono text-xs text-[#A1A1AA]">{result.correlationId}</span>
                )}
              </div>
              <pre className="text-[10px] font-mono bg-[#0A0A0B] border border-[#27272A] p-3 overflow-x-auto max-h-96">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div>
    <label className="font-mono text-[10px] uppercase text-[#71717A]">{label}</label>
    <div className="mt-1">{children}</div>
  </div>
);

export default OrderPortal;
