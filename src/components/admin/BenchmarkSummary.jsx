import React, { useMemo } from "react";
import { Layers, TrendingUp, TriangleAlert, ShieldCheck } from "lucide-react";

export default function BenchmarkSummary({ benchmarks = [] }) {
  const stats = useMemo(() => {
    const providers = new Set();
    let confidenceTotal = 0;
    let wide = 0;
    benchmarks.forEach((b) => {
      (b.quotes || []).forEach((q) => providers.add(q.provider_id || q.provider_name));
      confidenceTotal += Number(b.confidence) || 0;
      if (b.consistency === "wide") wide += 1;
    });
    return {
      services: benchmarks.length,
      providers: providers.size,
      confidence: benchmarks.length ? Math.round(confidenceTotal / benchmarks.length) : 0,
      wide,
    };
  }, [benchmarks]);

  const cards = [
    { label: "Services pooled", value: stats.services, icon: Layers },
    { label: "Providers quoting", value: stats.providers, icon: TrendingUp },
    { label: "Median confidence", value: `${stats.confidence}%`, icon: ShieldCheck },
    { label: "Need alignment", value: stats.wide, icon: TriangleAlert },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, value, icon: Icon }) => (
        <div key={label} className="wb-card p-3.5">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Icon className="h-3.5 w-3.5" />
            <p className="text-[9.5px] uppercase tracking-[0.08em]">{label}</p>
          </div>
          <p className="mt-1.5 font-heading text-xl font-extrabold text-secondary tnum">{value}</p>
        </div>
      ))}
    </div>
  );
}