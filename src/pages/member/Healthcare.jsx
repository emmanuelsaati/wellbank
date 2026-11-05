import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, MapPin, Phone, Stethoscope, CheckCircle2, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { PageHeader, EmptyState } from "@/components/PageBits";
import { Input } from "@/components/ui/input";
import StatusPill from "@/components/StatusPill";

export default function Healthcare() {
  const [term, setTerm] = useState("");

  const { data: providers = [], isLoading } = useQuery({
    queryKey: ["wb-providers-verified"],
    queryFn: async () => {
      const r = await base44.entities.Provider.filter({ status: "verified" }, { sort: "name", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter((p) =>
      [p.name, p.city, p.type, p.branch_name, ...(p.services || [])]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [providers, term]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Healthcare"
        title="Verified providers"
        body="Only facilities verified by Wellbank can authorise care against your Health Credits."
      />

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search by facility, city or service"
          className="h-12 pl-10"
        />
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading provider network…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="No providers found"
          body="Try a different search, or contact support if your preferred facility is not listed."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((p) => (
            <div key={p.id} className="wb-card flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-heading text-[15px] font-bold text-secondary">{p.name}</p>
                  <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                    {p.type}{p.branch_name ? ` · ${p.branch_name}` : ""}
                  </p>
                </div>
                <StatusPill status={p.status} dot={false} />
              </div>

              <div className="mt-3 space-y-1.5 text-[12px] text-slate-600">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" /> {p.address || p.city}
                </p>
                {p.phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" /> {p.phone}
                  </p>
                )}
              </div>

              {(p.services || []).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.services.slice(0, 3).map((s) => (
                    <span key={s} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" /> {s}
                    </span>
                  ))}
                  {p.services.length > 3 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                      +{p.services.length - 3}
                    </span>
                  )}
                </div>
              )}

              <Link
                to={`/app/request-care?provider=${p.id}`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F337A8] px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-[#d92a93]"
              >
                Request care here <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}