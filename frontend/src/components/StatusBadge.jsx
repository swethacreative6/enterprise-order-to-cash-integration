import React from "react";

const map = {
  SUCCESS: "text-emerald-400 border-emerald-400/40 bg-emerald-400/10",
  FAILED: "text-red-400 border-red-400/40 bg-red-400/10",
  IN_PROGRESS: "text-amber-400 border-amber-400/40 bg-amber-400/10 animate-pulse",
  DUPLICATE: "text-blue-400 border-blue-400/40 bg-blue-400/10",
  VALIDATION_ERROR: "text-red-400 border-red-400/40 bg-red-400/10",
  RECEIVED: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  VALIDATED: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  TRANSFORMED: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  CRM_LOOKUP: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  ERP_SUBMIT: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  WAREHOUSE_SUBMIT: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  CRM_UPDATE: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10",
  COMPLETED: "text-emerald-400 border-emerald-400/40 bg-emerald-400/10",
};

const StatusBadge = ({ status, className = "" }) => {
  const cls = map[status] || "text-zinc-300 border-zinc-500/40 bg-zinc-500/10";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-wide ${cls} ${className}`}
      data-testid={`status-badge-${status}`}
    >
      {status}
    </span>
  );
};

export default StatusBadge;
