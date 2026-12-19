import React from "react";

export default function Greeting({ name, subtitle, aside, children }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-heading text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-secondary">
          Hello, <span className="text-[#E8267F]">{name}</span>
        </h1>
        {subtitle && <p className="mt-1 text-[12px] text-slate-500">{subtitle}</p>}
        {children}
      </div>
      {aside}
    </div>
  );
}