import React from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Activity, Home, Inbox, PackageOpen, Settings, TerminalSquare, FileJson } from "lucide-react";

const nav = [
  { to: "/dashboard", label: "Overview", icon: Activity, id: "nav-overview" },
  { to: "/submit", label: "Order Portal", icon: PackageOpen, id: "nav-submit" },
  { to: "/transactions", label: "Transactions", icon: TerminalSquare, id: "nav-transactions" },
  { to: "/dlq", label: "Dead Letter Queue", icon: Inbox, id: "nav-dlq" },
  { to: "/simulators", label: "Simulators", icon: Settings, id: "nav-simulators" },
];

const Layout = () => {
  const loc = useLocation();
  return (
    <div className="min-h-screen flex bg-[#0A0A0B] text-[#F8FAFC]" data-testid="app-layout">
      <aside className="w-64 border-r border-[#27272A] bg-[#0A0A0B] flex flex-col sticky top-0 h-screen">
        <NavLink to="/" className="px-5 py-5 border-b border-[#27272A] flex items-center gap-2" data-testid="brand-link">
          <div className="w-7 h-7 bg-[#F97316] flex items-center justify-center rounded-sm">
            <span className="font-display font-black text-[#0A0A0B] text-sm">O</span>
          </div>
          <div>
            <div className="font-display font-black text-sm tracking-tight">O2C HUB</div>
            <div className="font-mono text-[10px] text-[#71717A]">v1.0.0 · integration</div>
          </div>
        </NavLink>
        <nav className="flex-1 py-3">
          {nav.map((n) => {
            const active = loc.pathname === n.to || (n.to === "/dashboard" && loc.pathname === "/dashboard");
            const Icon = n.icon;
            return (
              <NavLink
                key={n.to}
                to={n.to}
                data-testid={n.id}
                className={`flex items-center gap-3 px-5 py-2.5 text-sm border-l-2 transition-colors ${
                  active
                    ? "border-[#F97316] bg-[#1E1E22] text-white"
                    : "border-transparent text-[#A1A1AA] hover:bg-[#121214] hover:text-white"
                }`}
              >
                <Icon size={16} strokeWidth={1.5} />
                <span>{n.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <a
          href={`${process.env.REACT_APP_BACKEND_URL}/docs`}
          target="_blank"
          rel="noreferrer"
          className="mx-5 mb-4 border border-[#27272A] hover:border-[#F97316] px-3 py-2 flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-white transition-colors"
          data-testid="openapi-link"
        >
          <FileJson size={14} strokeWidth={1.5} />
          <span className="font-mono">OpenAPI · Swagger</span>
        </a>
      </aside>
      <main className="flex-1 min-w-0 grid-bg">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
