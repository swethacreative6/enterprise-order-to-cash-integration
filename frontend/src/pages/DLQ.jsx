import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { toast } from "sonner";
import TransactionDrawer from "../components/TransactionDrawer";
import { RotateCcw, Eye } from "lucide-react";

const DLQ = () => {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = () => api.dlq().then((r) => setRows(r.data));

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  const replay = async (corr) => {
    setBusy(corr);
    try {
      const r = await api.replay(corr);
      if (r.data.status === "SUCCESS") {
        toast.success(`Replay SUCCESS · new ${r.data.newCorrelationId}`);
      } else {
        toast.error(`Replay FAILED · new ${r.data.newCorrelationId}`);
      }
      load();
    } catch (e) {
      toast.error(e.message);
    }
    setBusy(null);
  };

  return (
    <div className="p-10 max-w-[1400px] mx-auto" data-testid="dlq-page">
      <div className="flex items-baseline justify-between border-b border-[#27272A] pb-5 mb-8">
        <div>
          <h1 className="font-display font-black text-3xl">Dead-Letter Queue</h1>
          <div className="font-mono text-[11px] text-[#71717A] mt-1">
            Transactions that exhausted retries — inspect and replay with the original payload
          </div>
        </div>
        <div className="font-mono text-[11px] text-[#A1A1AA]">
          {rows.length} entr{rows.length === 1 ? "y" : "ies"}
        </div>
      </div>

      <div className="border border-[#27272A]">
        <table className="w-full text-xs">
          <thead className="bg-[#121214] border-b border-[#27272A]">
            <tr>
              {["Failed at", "Correlation ID", "Customer", "Last Error", ""].map((h) => (
                <th key={h} className="text-left font-mono uppercase text-[10px] text-[#71717A] px-3 py-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-[#71717A] font-mono py-8">
                  DLQ is empty — nice.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <React.Fragment key={r.correlationId}>
                <tr className="border-b border-[#27272A]" data-testid={`dlq-row-${r.correlationId}`}>
                  <td className="px-3 py-2 font-mono text-[#A1A1AA]">{new Date(r.failedAt).toLocaleString()}</td>
                  <td className="px-3 py-2 font-mono">{r.correlationId}</td>
                  <td className="px-3 py-2 font-mono">{r.originalPayload?.customerId}</td>
                  <td className="px-3 py-2 font-mono text-red-400">{r.lastError}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3 justify-end">
                      <button
                        onClick={() => setPreview(preview === r.correlationId ? null : r.correlationId)}
                        className="text-[#A1A1AA] hover:text-white text-[11px] flex items-center gap-1"
                        data-testid={`dlq-preview-${r.correlationId}`}
                      >
                        <Eye size={12} /> payload
                      </button>
                      <button
                        onClick={() => setSelected(r.correlationId)}
                        className="text-[#A1A1AA] hover:text-white text-[11px]"
                        data-testid={`dlq-journey-${r.correlationId}`}
                      >
                        journey
                      </button>
                      <button
                        disabled={busy === r.correlationId}
                        onClick={() => replay(r.correlationId)}
                        className="bg-[#F97316] hover:bg-[#EA580C] disabled:bg-[#F97316]/40 text-black font-mono text-[11px] px-3 py-1.5 flex items-center gap-1"
                        data-testid={`dlq-replay-${r.correlationId}`}
                      >
                        <RotateCcw size={11} /> REPLAY
                      </button>
                    </div>
                  </td>
                </tr>
                {preview === r.correlationId && (
                  <tr className="bg-[#0A0A0B] border-b border-[#27272A]">
                    <td colSpan={5} className="p-4">
                      <pre className="text-[10px] font-mono bg-[#121214] border border-[#27272A] p-3 overflow-x-auto max-h-72">
                        {JSON.stringify(r.originalPayload, null, 2)}
                      </pre>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <TransactionDrawer correlationId={selected} onClose={() => setSelected(null)} />
    </div>
  );
};

export default DLQ;
