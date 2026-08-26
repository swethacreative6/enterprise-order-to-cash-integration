import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, GitBranch, Database, ShieldCheck, RefreshCw, Inbox, Activity } from "lucide-react";

const bgImg =
  "https://images.unsplash.com/photo-1644088379091-d574269d422f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2ODh8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGRhdGElMjBuZXR3b3JrJTIwbm9kZXN8ZW58MHx8fHwxNzg3NzY2Mjk1fDA&ixlib=rb-4.1.0&q=85";

const Landing = () => {
  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F8FAFC]" data-testid="landing-page">
      {/* NAV */}
      <header className="border-b border-[#27272A]">
        <div className="max-w-7xl mx-auto px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-[#F97316] flex items-center justify-center rounded-sm">
              <span className="font-display font-black text-[#0A0A0B] text-sm">O</span>
            </div>
            <div>
              <div className="font-display font-black text-sm tracking-tight">O2C INTEGRATION HUB</div>
              <div className="font-mono text-[10px] text-[#71717A]">enterprise · order-to-cash</div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <a
              href={`${process.env.REACT_APP_BACKEND_URL}/docs`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-[#A1A1AA] hover:text-white"
              data-testid="landing-openapi-link"
            >
              /openapi
            </a>
            <Link
              to="/dashboard"
              className="px-4 py-2 bg-[#F97316] hover:bg-[#EA580C] text-black text-xs font-mono font-medium tracking-wide transition-colors"
              data-testid="landing-launch-dashboard"
            >
              LAUNCH DASHBOARD →
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-[#27272A]">
        <img
          src={bgImg}
          alt=""
          aria-hidden
          className="absolute inset-0 w-full h-full object-cover opacity-[0.12] pointer-events-none"
        />
        <div className="relative max-w-7xl mx-auto px-8 py-24 grid grid-cols-12 gap-8">
          <div className="col-span-12 lg:col-span-8">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#F97316] border border-[#F97316]/40 px-3 py-1 mb-8">
              <span className="w-1.5 h-1.5 bg-[#F97316] animate-pulse" /> MULESOFT / BOOMI · PORTFOLIO REFERENCE ARCHITECTURE
            </div>
            <h1 className="font-display font-black text-5xl md:text-6xl leading-[1.02] tracking-tight">
              Order-to-Cash,
              <br />
              orchestrated across
              <br />
              <span className="text-[#F97316]">every system.</span>
            </h1>
            <p className="mt-8 max-w-2xl text-[#A1A1AA] text-base leading-relaxed">
              A production-style integration hub that ingests an order from a customer portal and orchestrates it
              through a Salesforce-shaped CRM, an ERP, and a warehouse — with canonical modelling, correlation IDs,
              idempotency, exponential-backoff retries, a dead-letter queue and full transaction tracing.
            </p>
            <div className="mt-10 flex items-center gap-4">
              <Link
                to="/submit"
                className="px-5 py-3 bg-[#F97316] hover:bg-[#EA580C] text-black text-xs font-mono font-medium flex items-center gap-2 transition-colors"
                data-testid="hero-cta-submit"
              >
                SUBMIT AN ORDER <ArrowRight size={14} />
              </Link>
              <Link
                to="/dashboard"
                className="px-5 py-3 border border-[#27272A] hover:border-[#F97316] text-xs font-mono text-[#F8FAFC] transition-colors"
                data-testid="hero-cta-dashboard"
              >
                VIEW OPS DASHBOARD
              </Link>
            </div>
          </div>
          <div className="col-span-12 lg:col-span-4 lg:pl-8 border-l border-dashed border-[#27272A]">
            <div className="font-mono text-[10px] uppercase text-[#71717A] mb-4">flow · runtime</div>
            <ol className="space-y-3 text-sm">
              {[
                "POST /api/orders",
                "Schema validation",
                "Generate correlation ID",
                "Idempotency check",
                "CRM customer lookup",
                "Transform → canonical",
                "ERP submission",
                "Warehouse dispatch",
                "CRM status update",
                "Audit + metrics",
              ].map((s, i) => (
                <li key={s} className="flex items-center gap-3 font-mono text-[13px] text-[#A1A1AA]">
                  <span className="text-[#F97316] w-6">{String(i + 1).padStart(2, "0")}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* PATTERNS */}
      <section className="max-w-7xl mx-auto px-8 py-24">
        <div className="flex items-baseline justify-between border-b border-[#27272A] pb-6 mb-10">
          <h2 className="font-display font-black text-3xl">Integration patterns</h2>
          <div className="font-mono text-[10px] text-[#71717A]">implemented · verifiable</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 border-t border-l border-[#27272A]">
          {[
            { icon: GitBranch, title: "Canonical model", desc: "Source-agnostic order representation, decoupled from ERP schema." },
            { icon: Database, title: "Content-based routing", desc: "Warehouse selection based on destination country (US → Dallas, EU → Frankfurt…)." },
            { icon: RefreshCw, title: "Retry + backoff", desc: "Exponential backoff with jitter across CRM / ERP / Warehouse legs." },
            { icon: Inbox, title: "Dead-letter queue", desc: "Terminal failures flow to DLQ with full context, ready for operator replay." },
            { icon: ShieldCheck, title: "Idempotency", desc: "`Idempotency-Key` header deduplicates replayed client requests." },
            { icon: Activity, title: "Observability", desc: "Per-transaction journey, latency, retry counts, TPM and DLQ counters." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="border-r border-b border-[#27272A] p-6 hover:bg-[#121214] transition-colors">
              <Icon size={20} strokeWidth={1.5} className="text-[#F97316]" />
              <div className="font-display font-black text-lg mt-4">{title}</div>
              <p className="mt-2 text-sm text-[#A1A1AA]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#27272A] py-6">
        <div className="max-w-7xl mx-auto px-8 flex items-center justify-between font-mono text-[10px] text-[#71717A]">
          <div>© 2026 · O2C INTEGRATION HUB · PORTFOLIO PROJECT</div>
          <div>FASTAPI · MONGODB · REACT · MULESOFT/BOOMI PATTERNS</div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
