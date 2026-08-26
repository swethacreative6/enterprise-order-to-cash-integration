import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { motion } from "framer-motion";

const KPI = ({ label, value, hint, testid }) => (
  <div className="border border-[#27272A] p-5 hover:bg-[#121214] transition-colors" data-testid={testid}>
    <div className="font-mono text-[10px] uppercase text-[#71717A]">{label}</div>
    <div className="font-display font-black text-4xl mt-2 tracking-tight">{value}</div>
    {hint && <div className="font-mono text-[10px] text-[#A1A1AA] mt-2">{hint}</div>}
  </div>
);

const Dashboard = () => {
  const [m, setM] = useState(null);
  const [err, setErr] = useState(null);

  const load = () => api.metrics().then((r) => setM(r.data)).catch((e) => setErr(e.message));

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-10 max-w-[1400px] mx-auto"
      data-testid="dashboard-page"
    >
      <div className="flex items-baseline justify-between border-b border-[#27272A] pb-5 mb-8">
        <div>
          <h1 className="font-display font-black text-3xl tracking-tight">Integration Operations</h1>
          <div className="font-mono text-[11px] text-[#71717A] mt-1">Real-time · refreshes every 4s</div>
        </div>
        <div className="font-mono text-[11px] text-[#A1A1AA]">
          BACKEND · <span className="text-emerald-400">HEALTHY</span>
        </div>
      </div>

      {err && <div className="text-red-400 font-mono text-xs mb-4">{err}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-0 border-t border-l border-[#27272A]" style={{ borderRight: 0, borderBottom: 0 }}>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-total" label="Total Transactions" value={m?.total ?? "—"} hint="Lifetime" />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-success" label="Successful" value={<span className="text-emerald-400">{m?.success ?? "—"}</span>} />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-failed" label="Failed" value={<span className="text-red-400">{m?.failed ?? "—"}</span>} />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-inprogress" label="In-Progress" value={<span className="text-amber-400">{m?.inProgress ?? "—"}</span>} />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-latency" label="Avg Latency" value={`${m?.avgLatencyMs ?? 0}`} hint="ms · success only" />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-tpm" label="Transactions / min" value={m?.tpm ?? 0} hint="rolling 60s window" />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-retries" label="Retry Count" value={m?.retryCount ?? 0} hint="across all legs" />
        </div>
        <div className="border-r border-b border-[#27272A]">
          <KPI testid="kpi-dlq" label="Dead-Letter Queue" value={<span className="text-red-400">{m?.dlqCount ?? 0}</span>} />
        </div>
      </div>

      <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#27272A] p-6" data-testid="dashboard-flow-card">
          <div className="font-mono text-[10px] uppercase text-[#71717A] mb-4">integration flow</div>
          <ol className="space-y-3 font-mono text-sm">
            {[
              "01 · Received @ /api/orders",
              "02 · Schema validated (Pydantic + canonical constraints)",
              "03 · Correlation ID generated (corr-***)",
              "04 · Idempotency-Key deduplicated",
              "05 · CRM customer lookup (retry × 3)",
              "06 · Transform → Canonical (subtotal + tax)",
              "07 · ERP submit (exp backoff + timeout)",
              "08 · Warehouse dispatch (routed by country)",
              "09 · CRM status update",
              "10 · Audit + metrics persisted",
            ].map((s) => (
              <li key={s} className="text-[#A1A1AA]">
                {s}
              </li>
            ))}
          </ol>
        </div>
        <div className="border border-[#27272A] p-6" data-testid="dashboard-arch-card">
          <div className="font-mono text-[10px] uppercase text-[#71717A] mb-4">architecture · systems</div>
          <div className="space-y-4 font-mono text-sm">
            <Row src="Customer Order Portal" dst="Integration Hub" note="HTTP · POST /api/orders + x-api-key" />
            <Row src="Integration Hub" dst="Salesforce CRM (sim)" note="lookup customer · update status" />
            <Row src="Integration Hub" dst="ERP (sim)" note="submit canonical order · create ERP-*" />
            <Row src="Integration Hub" dst="Warehouse (sim)" note="fulfillment · routed by country" />
            <Row src="Integration Hub" dst="Dead-Letter Queue" note="terminal failures · replayable" />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const Row = ({ src, dst, note }) => (
  <div className="flex flex-col border-b border-dashed border-[#27272A] pb-3 last:border-transparent">
    <div className="flex items-center gap-3">
      <span className="text-[#F8FAFC]">{src}</span>
      <span className="text-[#F97316]">→</span>
      <span className="text-[#F8FAFC]">{dst}</span>
    </div>
    <div className="text-[11px] text-[#71717A]">{note}</div>
  </div>
);

export default Dashboard;
