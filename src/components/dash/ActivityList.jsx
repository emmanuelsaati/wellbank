import React from "react";
import { Link } from "react-router-dom";

export default function ActivityList({ items = [], empty = "Nothing yet." }) {
  if (!items.length) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white px-4 py-8 text-center text-[11.5px] text-slate-500">
        {empty}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
      {items.map((item, index) => {
        const Row = item.to ? Link : "div";
        return (
          <Row
            key={item.id}
            {...(item.to ? { to: item.to } : {})}
            className={`flex items-center gap-3 px-3.5 py-3 ${index ? "border-t border-slate-50" : ""}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
              {item.icon && <item.icon className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-secondary">{item.title}</p>
              <p className="mt-0.5 truncate text-[10.5px] text-slate-500">{item.meta}</p>
            </div>
            <p
              className={`shrink-0 text-[12px] font-bold tnum ${
                item.tone === "in" ? "text-emerald-600" : "text-secondary"
              }`}
            >
              {item.amount}
            </p>
          </Row>
        );
      })}
    </div>
  );
}