import React from "react";
import { Link } from "react-router-dom";

export default function QuickActions({ items = [], allTo, allLabel = "See All" }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-secondary">Quick Actions</p>
        {allTo && (
          <Link to={allTo} className="text-[11px] font-semibold text-[#E8267F]">
            {allLabel}
          </Link>
        )}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {items.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-white px-1 py-3 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-[0.98]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDEBF5] text-[#E8267F]">
              <item.icon className="h-[17px] w-[17px]" />
            </span>
            <span className="text-[10.5px] font-semibold leading-tight text-slate-600">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}