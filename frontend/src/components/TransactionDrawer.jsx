import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight } from "lucide-react";
import StatusBadge from "./StatusBadge";
import { api } from "../lib/api";

const TransactionDrawer = ({ correlationId, onClose }) => {
  const [txn, setTxn] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!correlationId) return;
    setLoading(true);
    api.getTransaction(correlationId).then((r) => {
      setTxn(r.data);
      setLoading(false);
    });
  }, [correlationId]);

  return (
    <AnimatePresence>
      {correlationId && (
        <>
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            data-testid="drawer-backdrop"
          />
          <motion.aside
            className="fixed right-0 top-0 h-screen w-full max-w-[640px] bg-[#121214] border-l border-[#27272A] z-50 overflow-y-auto"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            data-testid="transaction-drawer"
          >
            <div className="sticky top-0 bg-[#121214]/95 backdrop-blur border-b border-[#27272A] px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase text-[#71717A]">Correlation ID</div>
                <div className="font-mono text-sm">{correlationId}</div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-[#1E1E22] transition-colors"
                data-testid="drawer-close"
              >
                <X size={16} />
              </button>
            </div>
            {loading || !txn ? (
              <div className="p-6 text-[#71717A] font-mono text-xs">Loading transaction…</div>
            ) : (
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <Meta label="Transaction ID" value={txn.transactionId} mono />
                  <Meta label="Status" value={<StatusBadge status={txn.status} />} />
                  <Meta label="Source" value={txn.sourceSystem} mono />
                  <Meta label="Destination" value={txn.destinationSystem} mono />
                  <Meta label="Started" value={new Date(txn.startedAt).toLocaleString()} />
                  <Meta label="Latency" value={`${txn.totalLatencyMs || 0} ms`} mono />
                  {txn.erpOrderId && <Meta label="ERP Order" value={txn.erpOrderId} mono />}
                  {txn.fulfillmentId && <Meta label="Fulfillment" value={txn.fulfillmentId} mono />}
                </div>

                {txn.lastError && (
                  <div className="border border-red-400/40 bg-red-400/5 p-3 text-xs">
                    <div className="text-red-400 font-mono uppercase text-[10px] mb-1">Last Error</div>
                    <div className="font-mono">{txn.lastError}</div>
                  </div>
                )}

                <div>
                  <div className="text-[10px] font-mono uppercase text-[#71717A] mb-3">Integration Journey</div>
                  <ol className="space-y-0">
                    {(txn.journey || []).map((step, idx) => (
                      <li key={idx} className="relative pl-8 pb-4 border-l border-dashed border-[#27272A] last:border-transparent">
                        <span
                          className={`absolute -left-[7px] top-1 w-3.5 h-3.5 border ${
                            step.status === "SUCCESS"
                              ? "border-emerald-400 bg-emerald-400/30"
                              : step.status === "FAILED"
                              ? "border-red-400 bg-red-400/30"
                              : "border-amber-400 bg-amber-400/30 animate-pulse"
                          }`}
                        />
                        <div className="flex items-center gap-3">
                          <StatusBadge status={step.step} />
                          <StatusBadge status={step.status} />
                          {step.attempts > 1 && (
                            <span className="font-mono text-[10px] text-amber-400">retry×{step.attempts - 1}</span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-[#A1A1AA] font-mono">
                          {step.finishedAt ? new Date(step.finishedAt).toLocaleTimeString() : ""}
                          {typeof step.latencyMs === "number" && ` · ${step.latencyMs}ms`}
                        </div>
                        {step.error && <div className="mt-1 text-[11px] text-red-400 font-mono">{step.error}</div>}
                        {step.canonical && (
                          <pre className="mt-2 text-[10px] font-mono bg-[#0A0A0B] border border-[#27272A] p-2 overflow-x-auto">
                            {JSON.stringify(step.canonical, null, 2)}
                          </pre>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>

                <div>
                  <div className="text-[10px] font-mono uppercase text-[#71717A] mb-2 flex items-center gap-2">
                    Original Payload <ArrowRight size={11} />
                  </div>
                  <pre className="text-[10px] font-mono bg-[#0A0A0B] border border-[#27272A] p-3 overflow-x-auto">
                    {JSON.stringify(txn.originalPayload, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

const Meta = ({ label, value, mono }) => (
  <div>
    <div className="text-[10px] font-mono uppercase text-[#71717A]">{label}</div>
    <div className={mono ? "font-mono text-sm" : "text-sm"}>{value}</div>
  </div>
);

export default TransactionDrawer;
