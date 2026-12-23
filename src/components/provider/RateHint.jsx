import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { money, hc } from "@/lib/wb";
import { cn } from "@/lib/utils";

export default function RateHint({ name, kind, category, price }) {
  const [hint, setHint] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = String(name || "").trim();
    if (term.length < 3) {
      setHint(null);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await base44.functions.invoke("rateHint", { name: term, kind, category });
        if (active) setHint(res.data);
      } catch {
        if (active) setHint(null);
      } finally {
        if (active) setLoading(false);
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [name, kind, category]);

  if (loading && !hint) {
    return <p className="mt-1.5 text-[10.5px] text-slate-400">Checking the network rate…</p>;
  }
  if (!hint?.available) return null;

  const yourPrice = Number(price) || 0;
  const diff = yourPrice > 0 ? Math.round(((yourPrice - hint.median_price) / hint.median_price) * 100) : null;

  return (
    <div className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-[10.5px] leading-relaxed text-slate-600">
        Network median{" "}
        <b className="text-secondary tnum">{money(hint.median_price)}</b> ({hc(hint.credits)} HC) from{" "}
        {hint.providers_count} providers
        {hint.scope === "category" ? " in this group" : ""}.
      </p>
      {diff !== null && (
        <p
          className={cn(
            "mt-0.5 text-[10px] font-semibold tnum",
            Math.abs(diff) <= 10 ? "text-emerald-600" : diff > 0 ? "text-amber-600" : "text-blue-600"
          )}
        >
          Your price is {diff === 0 ? "level with the median" : `${Math.abs(diff)}% ${diff > 0 ? "above" : "below"} the median`}.
        </p>
      )}
    </div>
  );
}