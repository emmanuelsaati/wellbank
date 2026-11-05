import React from "react";
import { statusTone, humanStatus } from "@/lib/wb";
import { cn } from "@/lib/utils";

export default function StatusPill({ status, className, dot = true }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none",
        statusTone(status),
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {humanStatus(status)}
    </span>
  );
}