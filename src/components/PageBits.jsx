import React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({ icon: Icon, title, body, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center", className)}>
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
          <Icon className="h-5 w-5 text-slate-400" />
        </span>
      )}
      <p className="font-heading text-sm font-bold text-secondary">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SectionHeading({ title, body, action, className }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div>
        <h2 className="font-heading text-[15px] font-bold tracking-[-0.01em] text-secondary">{title}</h2>
        {body && <p className="mt-1 text-xs leading-relaxed text-slate-500">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, body, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b10076]">{eyebrow}</p>
        )}
        <h1 className="mt-1.5 font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary sm:text-[28px]">
          {title}
        </h1>
        {body && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{body}</p>}
      </div>
      {action}
    </div>
  );
}