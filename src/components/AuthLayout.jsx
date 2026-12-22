import React from "react";
import { LOGO_URL } from "@/lib/brand";
import { ShieldCheck, ScanLine, WifiOff } from "lucide-react";

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[0.95fr_1fr]">
      {/* Brand panel */}
      <aside className="wb-navy relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#F337A8]/25 blur-3xl" />
        <img
          src={LOGO_URL}
          alt="Wellbank"
          className="h-11 w-auto brightness-0 invert"
          draggable={false}
        />

        <div className="relative">
          <h2 className="max-w-sm font-heading text-4xl font-extrabold leading-[1.08] tracking-[-0.035em] text-white">
            Healthcare shouldn't wait for payday.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/55">
            Your Health Payment Account, Health Credits and verified providers — with a clear record of every
            transaction.
          </p>
          <div className="mt-10 space-y-3">
            {[
              { icon: ShieldCheck, text: "Every credit movement is ledgered and auditable" },
              { icon: ScanLine, text: "Verified at the clinic with your Wellbank ID" },
              { icon: WifiOff, text: "Built for low bandwidth on Android" },
            ].map((f) => (
              <div key={f.text} className="flex items-center gap-3 text-[13px] text-white/65">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05]">
                  <f.icon className="h-4 w-4 text-[#ffafd3]" />
                </span>
                {f.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] leading-relaxed text-white/35">
          Wellbank provides Health Payment Accounts and Health Credits. It is not an insurance company and does
          not provide medical diagnosis.
        </p>
      </aside>

      {/* Form side */}
      <main className="flex min-h-screen flex-col px-5 py-8 sm:px-8">
        <div className="lg:hidden">
          <img src={LOGO_URL} alt="Wellbank" className="h-9 w-auto" draggable={false} />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary sm:text-[28px]">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}

          <div className="mt-7">{children}</div>

          {footer && <p className="mt-7 text-center text-sm text-slate-500">{footer}</p>}
        </div>

        <p className="mx-auto w-full max-w-sm text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} Wellbank · Freetown, Sierra Leone
        </p>
      </main>
    </div>
  );
}