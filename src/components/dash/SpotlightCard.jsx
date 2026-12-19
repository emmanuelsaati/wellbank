import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export default function SpotlightCard({ title, body, to, cta = "Learn More", icon: Icon }) {
  return (
    <Link
      to={to}
      className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-[#FDEBF5] p-4 transition active:scale-[0.99]"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold text-secondary">{title}</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">{body}</p>
        <span className="mt-2 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#E8267F]">
          {cta} <ChevronRight className="h-3 w-3" />
        </span>
      </div>
      {Icon && (
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-[#E8267F]">
          <Icon className="h-6 w-6" />
        </span>
      )}
    </Link>
  );
}