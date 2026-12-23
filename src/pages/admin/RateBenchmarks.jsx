import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Wand2, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { logEvent } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import BenchmarkSummary from "@/components/admin/BenchmarkSummary";
import BenchmarkCard from "@/components/admin/BenchmarkCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";

const list = (r) => (Array.isArray(r) ? r : r?.items || []);

export default function RateBenchmarks() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");

  const { data: benchmarks = [], isLoading } = useQuery({
    queryKey: ["wb-rate-benchmarks"],
    queryFn: async () =>
      list(await base44.entities.RateBenchmark.list({ sort: "-quotes_count", limit: 200 })),
  });

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return benchmarks;
    return benchmarks.filter((b) =>
      `${b.category} ${b.service_label}`.toLowerCase().includes(term)
    );
  }, [benchmarks, query]);

  const run = async (payload, action) => {
    setBusy(action);
    try {
      const res = await base44.functions.invoke("computeRateBenchmarks", payload);
      const data = res.data || {};
      await qc.invalidateQueries({ queryKey: ["wb-rate-benchmarks"] });
      await qc.invalidateQueries({ queryKey: ["wb-provider-plans"] });
      await qc.invalidateQueries({ queryKey: ["wb-admin-plans"] });
      if (payload.mode === "apply") {
        await logEvent({
          actor: session?.user,
          action: "rate_benchmark.applied",
          entity: "RateBenchmark",
          details: `${data.rates_updated || 0} rates updated · ${data.rates_created || 0} created · ${data.plans_aligned || 0} plans aligned`,
          severity: "info",
        });
      }
      toast({
        title:
          payload.mode === "apply"
            ? "Median rate applied across the network"
            : "Medians recomputed from provider quotes",
        description:
          payload.mode === "apply"
            ? `${data.rates_updated || 0} rates updated, ${data.rates_created || 0} added, ${data.plans_aligned || 0} plans aligned.`
            : `${data.benchmarks || 0} services pooled from ${data.created || 0} new and ${data.updated || 0} refreshed.`,
      });
    } catch (error) {
      toast({ title: "Could not update rates", description: error?.response?.data?.error || error.message });
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Smart pricing"
        title="Pooled rate benchmarks"
        body="Every provider's own quote for a service is pooled and the median becomes the single rate used across the network. Outliers are set aside so one expensive facility cannot drag the plan."
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-10 text-[12px]"
              disabled={!!busy}
              onClick={() => run({ mode: "compute" }, "compute")}
            >
              <RefreshCw className={busy === "compute" ? "mr-1.5 h-4 w-4 animate-spin" : "mr-1.5 h-4 w-4"} />
              Recompute
            </Button>
            <Button
              className="h-10 text-[12px] bg-[#F337A8] hover:bg-[#d92a93]"
              disabled={!!busy || benchmarks.length === 0}
              onClick={() => run({ mode: "apply" }, "apply")}
            >
              <Wand2 className="mr-1.5 h-4 w-4" />
              Apply medians
            </Button>
          </div>
        }
      />

      <BenchmarkSummary benchmarks={benchmarks} />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a service or product"
          className="h-10 pl-9"
        />
      </div>

      {isLoading ? (
        <div className="wb-card p-6 text-center text-[12px] text-slate-500">Pooling provider rates…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No benchmarks yet"
          body="Providers price their services and products on their own pages. Recompute to pool those quotes into a median per service."
          action={
            <Button className="h-10 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => run({ mode: "compute" }, "compute")}>
              <RefreshCw className="mr-1.5 h-4 w-4" /> Pool provider rates
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((benchmark) => (
            <BenchmarkCard
              key={benchmark.id}
              benchmark={benchmark}
              applying={busy === benchmark.key}
              onApply={(b) => run({ mode: "apply", keys: [b.key] }, b.key)}
            />
          ))}
        </div>
      )}
    </div>
  );
}