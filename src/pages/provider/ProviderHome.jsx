import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { QrCode, ListChecks, Wallet, Building2, ArrowRight, ShieldAlert, Store as StoreIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, fmtDate, money } from "@/lib/wb";
import { PageHeader, EmptyState, SectionHeading } from "@/components/PageBits";
import MetricCard from "@/components/MetricCard";
import StatusPill from "@/components/StatusPill";

export default function ProviderHome() {
  const { data: session } = useSession();
  const provider = session?.provider;

  const { data: requests = [] } = useQuery({
    queryKey: ["wb-provider-requests", session?.user?.email],
    queryFn: async () => {
      const r = await base44.entities.ServiceRequest.filter(
        { provider_email: session.user.email },
        { sort: "-created_date", limit: 20 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!session?.user?.email,
  });

  const { data: rates = [] } = useQuery({
    queryKey: ["wb-provider-rates", provider?.id, session?.user?.email],
    queryFn: async () => {
      const r = await base44.entities.ProviderPlan.filter(
        provider?.id ? { provider_id: provider.id } : { provider_email: session.user.email },
        { sort: "-created_date", limit: 50 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!provider?.id || !!session?.user?.email,
  });

  const settled = requests.filter((r) => r.status === "completed");
  const open = requests.filter((r) => ["approved", "requested"].includes(r.status));
  const credits = settled.reduce((s, r) => s + (r.credits || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Provider portal"
        title={provider?.name || "Facility"}
        body={provider?.branch_name ? `${provider.branch_name} · ${provider.city}` : provider?.city}
        action={<StatusPill status={provider?.status || "pending"} />}
      />

      {provider?.status !== "verified" && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="text-[13px] font-semibold text-amber-900">Verification in progress</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-amber-800">
              Wellbank operations review your facility and contract before you can authorise care. You can
              still explore the portal.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Open authorisations" value={open.length} hint="Awaiting completion" tone="navy" />
        <MetricCard label="Completed services" value={settled.length} hint="All time" />
        <MetricCard label="Credits settled" value={`${hc(credits)} HC`} hint="Against your facility" />
        <MetricCard label="Facility code" value={provider?.verification_code || "—"} hint="Share at reception" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/provider/verify" className="wb-card flex items-center gap-4 p-5 transition hover:border-[#F337A8]">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCE8F4]">
            <QrCode className="h-5 w-5 text-[#b10076]" />
          </span>
          <span className="flex-1">
            <span className="block font-heading text-sm font-bold text-secondary">Verify a member</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">Scan the Wellbank ID or enter the code.</span>
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300" />
        </Link>
        <Link to="/provider/requests" className="wb-card flex items-center gap-4 p-5 transition hover:border-[#F337A8]">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100">
            <ListChecks className="h-5 w-5 text-slate-600" />
          </span>
          <span className="flex-1">
            <span className="block font-heading text-sm font-bold text-secondary">Service requests</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">Complete a service and issue a receipt.</span>
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300" />
        </Link>
        <Link to="/provider/store" className="wb-card flex items-center gap-4 p-5 transition hover:border-[#F337A8] sm:col-span-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCE8F4]">
            <StoreIcon className="h-5 w-5 text-[#b10076]" />
          </span>
          <span className="flex-1">
            <span className="block font-heading text-sm font-bold text-secondary">Your storefront</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              Add your medicines, tests and services once. Members buy them with Health Credits.
            </span>
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300" />
        </Link>
      </div>

      <div>
        <SectionHeading title="Recent activity" />
        <div className="mt-3">
          {requests.length === 0 ? (
            <EmptyState icon={ListChecks} title="No requests yet" body="Verified members you serve will appear here." />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {requests.slice(0, 6).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">{r.member_name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{r.category} · {fmtDate(r.created_date)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <p className="text-[12px] font-semibold text-secondary tnum">{hc(r.credits)} HC</p>
                    <StatusPill status={r.status} dot={false} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <SectionHeading
          title="Your agreed rates"
          body="Set by Wellbank operations. These are the tariffs your facility is paid per service."
        />
        <div className="mt-3">
          {rates.length === 0 ? (
            <EmptyState icon={Wallet} title="No rates set yet" body="Wellbank operations will publish your agreed tariffs here." />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {rates.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">
                      {r.category}{r.service_label ? ` · ${r.service_label}` : ""}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {r.plan_name || "All plans"} · {hc(r.credits)} HC · co-pay {money(r.copay || 0)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <p className="text-[12px] font-semibold text-secondary tnum">{money(r.tariff || 0)}</p>
                    <StatusPill status={r.status || "draft"} dot={false} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="wb-card p-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-slate-400" />
            <p className="text-[12px] font-bold text-secondary">Contract</p>
          </div>
          <p className="mt-2 text-[12px] text-slate-500">
            Status: <span className="font-semibold text-secondary">{provider?.contract_status || "none"}</span> · negotiated
            adjustment <span className="font-semibold text-secondary">{provider?.rate_adjustment_pct || 0}%</span>
          </p>
        </div>
        <div className="wb-card p-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-slate-400" />
            <p className="text-[12px] font-bold text-secondary">Settlement</p>
          </div>
          <p className="mt-2 text-[12px] text-slate-500">
            {money(settled.reduce((s, r) => s + (r.pricing_snapshot?.healthcare_value || 0), 0))} of healthcare value
            completed.
          </p>
        </div>
      </div>
    </div>
  );
}