import React from "react";

export default function BalanceCard({ label, caption, amount, note, action, className = "" }) {
  return (
    <div className={`wb-pink relative overflow-hidden rounded-[26px] p-5 ${className}`}>
      <span className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border border-white/20" />
      <span className="pointer-events-none absolute -right-1 top-4 h-28 w-28 rounded-full border border-white/15" />
      <span className="pointer-events-none absolute -bottom-10 right-6 h-24 w-24 rounded-full bg-white/10 blur-xl" />
      <div className="relative">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/80">{label}</p>
        <p className="mt-3 text-[11px] font-medium text-white/75">{caption}</p>
        <p className="mt-1 font-heading text-[30px] font-extrabold leading-none tracking-[-0.02em] text-white tnum">
          {amount}
        </p>
        {note && <p className="mt-2 text-[11px] leading-relaxed text-white/75">{note}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}