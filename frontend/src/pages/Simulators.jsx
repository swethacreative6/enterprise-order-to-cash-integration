import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { toast } from "sonner";

const MODES = [
  { label: "OFF — normal", value: "" },
  { label: "HTTP 400", value: "400" },
  { label: "HTTP 401", value: "401" },
  { label: "HTTP 429 (retriable)", value: "429" },
  { label: "HTTP 500 (retriable)", value: "500" },
  { label: "Timeout (retriable)", value: "timeout" },
];

const Simulators = () => {
  const [cfg, setCfg] = useState({ crm_fail_mode: "", erp_fail_mode: "", warehouse_fail_mode: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.simulators().then((r) => {
      setCfg({
        crm_fail_mode: r.data.crm_fail_mode || "",
        erp_fail_mode: r.data.erp_fail_mode || "",
        warehouse_fail_mode: r.data.warehouse_fail_mode || "",
      });
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.updateSimulators({
        crm_fail_mode: cfg.crm_fail_mode || null,
        erp_fail_mode: cfg.erp_fail_mode || null,
        warehouse_fail_mode: cfg.warehouse_fail_mode || null,
      });
      toast.success("Simulator configuration saved");
    } catch (e) {
      toast.error(e.message);
    }
    setSaving(false);
  };

  const Card = ({ title, k, desc }) => (
    <div className="border border-[#27272A] p-6" data-testid={`sim-card-${k}`}>
      <div className="font-display font-black text-xl">{title}</div>
      <p className="text-[#A1A1AA] text-xs mt-1">{desc}</p>
      <label className="font-mono text-[10px] uppercase text-[#71717A] mt-6 block">Failure Mode</label>
      <select
        value={cfg[k]}
        onChange={(e) => setCfg({ ...cfg, [k]: e.target.value })}
        className="w-full mt-1 bg-[#0A0A0B] border border-[#27272A] px-3 py-2 font-mono text-sm focus:border-[#F97316]"
        data-testid={`sim-select-${k}`}
      >
        {MODES.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <div className="mt-4 font-mono text-[10px] text-[#71717A]">
        current: <span className={cfg[k] ? "text-red-400" : "text-emerald-400"}>{cfg[k] || "OFF"}</span>
      </div>
    </div>
  );

  return (
    <div className="p-10 max-w-[1200px] mx-auto" data-testid="simulators-page">
      <div className="border-b border-[#27272A] pb-5 mb-8">
        <h1 className="font-display font-black text-3xl">Simulator Controls</h1>
        <div className="font-mono text-[11px] text-[#71717A] mt-1">
          Global failure toggles for downstream systems · overridable per-request via ?simulateErp=…
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card title="Salesforce CRM" k="crm_fail_mode" desc="Customer lookup + status update service" />
        <Card title="ERP" k="erp_fail_mode" desc="Order creation service · content-based routing target" />
        <Card title="Warehouse" k="warehouse_fail_mode" desc="Fulfillment dispatch · routed by country" />
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="mt-8 px-6 py-3 bg-[#F97316] hover:bg-[#EA580C] disabled:bg-[#F97316]/40 text-black font-mono text-sm font-medium"
        data-testid="save-simulators"
      >
        {saving ? "SAVING…" : "SAVE CONFIGURATION"}
      </button>

      <div className="mt-12 border border-[#27272A] p-6" data-testid="sim-doc">
        <div className="font-mono text-[10px] uppercase text-[#71717A] mb-3">Behaviour</div>
        <ul className="space-y-2 text-sm text-[#A1A1AA] font-mono">
          <li>· HTTP 400 / 401 → non-retriable, transaction FAILS fast → DLQ</li>
          <li>· HTTP 429 / 500 / timeout → retried with exponential backoff (base 200ms, ×2, max 3 attempts)</li>
          <li>· Timeouts abort after 1500ms and count as a retry</li>
          <li>· All failures enter the DLQ with full journey + last error</li>
        </ul>
      </div>
    </div>
  );
};

export default Simulators;
