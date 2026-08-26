import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import StatusBadge from "../components/StatusBadge";
import TransactionDrawer from "../components/TransactionDrawer";
import { Search, RefreshCw } from "lucide-react";

const Transactions = () => {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    api.listTransactions(q).then((r) => {
      setRows(r.data);
      setLoading(false);
    });
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="p-10 max-w-[1400px] mx-auto" data-testid="transactions-page">
      <div className="flex items-baseline justify-between border-b border-[#27272A] pb-5 mb-8">
        <div>
          <h1 className="font-display font-black text-3xl">Transactions</h1>
          <div className="font-mono text-[11px] text-[#71717A] mt-1">Click a row to inspect the integration journey</div>
        </div>
        <button onClick={load} className="text-[#A1A1AA] hover:text-white flex items-center gap-2 text-xs font-mono" data-testid="refresh-transactions">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> refresh
        </button>
      </div>

      <div className="mb-4 relative">
        <Search size={14} className="absolute left-3 top-3 text-[#71717A]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="search correlationId, transactionId, customerId, email…"
          className="w-full bg-[#0A0A0B] border border-[#27272A] pl-9 pr-3 py-2 font-mono text-xs focus:border-[#F97316]"
          data-testid="txn-search"
        />
      </div>

      <div className="border border-[#27272A]">
        <table className="w-full text-xs">
          <thead className="bg-[#121214] border-b border-[#27272A]">
            <tr>
              {["Started", "Correlation ID", "Customer", "Country", "Status", "Latency", "Retries"].map((h) => (
                <th key={h} className="text-left font-mono uppercase text-[10px] text-[#71717A] px-3 py-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center text-[#71717A] font-mono py-8">
                  no transactions · submit an order to begin
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const retries = (r.journey || []).reduce((s, j) => s + Math.max(0, (j.attempts || 1) - 1), 0);
              return (
                <tr
                  key={r.correlationId}
                  onClick={() => setSelected(r.correlationId)}
                  className="border-b border-[#27272A] hover:bg-[#1E1E22] cursor-pointer"
                  data-testid={`txn-row-${r.correlationId}`}
                >
                  <td className="px-3 py-2 font-mono text-[#A1A1AA]">
                    {new Date(r.startedAt).toLocaleTimeString()}
                  </td>
                  <td className="px-3 py-2 font-mono">{r.correlationId}</td>
                  <td className="px-3 py-2 font-mono">{r.originalPayload?.customerId}</td>
                  <td className="px-3 py-2 font-mono">{r.originalPayload?.shippingAddress?.country}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-3 py-2 font-mono">{r.totalLatencyMs ?? "—"} ms</td>
                  <td className="px-3 py-2 font-mono">{retries || "0"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TransactionDrawer correlationId={selected} onClose={() => setSelected(null)} />
    </div>
  );
};

export default Transactions;
