import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  QrCode,
  Stethoscope,
  ArrowRight,
  ArrowUpRight,
  Megaphone,
  CalendarClock,
  ShieldCheck,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { money, hc, fmtDate, statusTone, humanStatus } from "@/lib/wb";
import StatusPill from "@/components/StatusPill";
import { EmptyState, SectionHeading } from "@/components/PageBits";
import { cn } from "@/lib/utils";

export default function MemberHome() {
  const { data: session } = useSession();
  const member = session?.member;
  const hpa = session?.hpa;
  const summary = session?.summary || { available: 0, reserved: 0, used: 0, granted: 0 };
  const email = session?.user?.email;
  const value = (summary.available || 0) * (hpa?.credit_value_nle || 1);

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-member-tx", email],
    queryFn: async () => {
      const r = await base44.entities.Transaction.filter({ member_email: email }, { sort: "-created_date", limit: 4 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!email,
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ["wb-announcements"],
    queryFn: async () => {
      const r = await base44.entities.Announcement.filter({ status: "published" }, { sort: "-created_date", limit: 10 });
      const list = Array.isArray(r) ? r : r?.items || [];
      return list.filter((a) => ["all", "member"].includes(a.audience));
    },
  });

  const firstName = (member?.full_name || session?.user?.full_name || "there").split(" ")[0];
  const pending = hpa?.status !== "active";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary sm:text-[28px]">
            Hello, {firstName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {member?.org_name && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                {member.org_name}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600">
              {member?.member_code || "—"}
            </span>
          </div>
        </div>
        <StatusPill status={member?.status || "pending"} />
      </div>

      {/* Account card */}
      <div className="wb-navy relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F337A8]/20 blur-3xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                {hpa?.plan_name || "Plan pending"}
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-heading text-[2.6rem] font-extrabold leading-none tracking-[-0.04em] text-white tnum">
                  {hc(summary.available)}
                </span>
                <span className="font-heading text-base font-bold text-[#ffafd3]">HC</span>
              </div>
              <p className="mt-1.5 text-xs text-white/50">
                ≈ {money(value, hpa?.currency)} in healthcare value
              </p>
            </div>
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">
              {humanStatus(hpa?.status || "pending")}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
            {[
              ["Reserved", hc(summary.reserved)],
              ["Used", hc(summary.used)],
              ["Granted", hc(summary.granted)],
            ].map(([label, v]) => (
              <div key={label}>
                <p className="text-[10px] uppercase tracking-[0.1em] text-white/40">{label}</p>
                <p className="mt-1 font-heading text-base font-bold text-white tnum">{v}</p>
              </div>
            ))}
          </div>

          {pending ? (
            <div className="mt-5 rounded-xl border border-amber-300/25 bg-amber-400/10 px-4 py-3 text-[12px] leading-relaxed text-amber-100">
              Your account is awaiting activation. Wellbank operations will confirm your enrolment and release
              your first credits.
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/app/id"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#F337A8] px-4 py-3.5 text-[13px] font-semibold text-white transition hover:bg-[#d92a93]"
              >
                <QrCode className="h-4 w-4" /> Show Wellbank ID
              </Link>
              <Link
                to="/app/healthcare"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-4 py-3.5 text-[13px] font-semibold text-white transition hover:bg-white/10"
              >
                <Stethoscope className="h-4 w-4" /> Find healthcare
              </Link>
            </div>
          )}
        </div>
      </div>

      {announcements.length > 0 && (
        <div className="rounded-xl border border-[#F337A8]/20 bg-[#FCE8F4] px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#b10076]" />
            <div>
              <p className="text-[13px] font-semibold text-[#8b005c]">{announcements[0].title}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#8b005c]/80">{announcements[0].body}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="wb-card p-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-slate-400" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              Next contribution
            </p>
          </div>
          <p className="mt-2 font-heading text-xl font-extrabold text-secondary tnum">
            {money(hpa?.next_contribution_amount || 0, hpa?.currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {hpa?.sponsor_type === "member" ? "Self-funded" : `Funded by ${hpa?.sponsor_org_name || "sponsor"}`}
            {" · due "}
            {fmtDate(hpa?.next_contribution_date)}
          </p>
        </div>
        <div className="wb-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-400" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Cover check</p>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
            {pending
              ? "Your cover starts once your account is activated."
              : "Your account is active. Present your Wellbank ID at any verified provider."}
          </p>
          <Link to="/app/credits" className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[#b10076]">
            See benefit rules <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div>
        <SectionHeading
          title="Recent activity"
          action={
            <Link to="/app/transactions" className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#b10076]">
              All receipts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="mt-3">
          {txs.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No care recorded yet"
              body="When you visit a verified provider, the visit and receipt will appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {txs.map((t) => (
                <Link
                  key={t.id}
                  to={`/app/transactions/${t.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">{t.service_label || t.category}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {t.provider_name} · {fmtDate(t.created_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-secondary tnum">−{hc(t.credits_consumed)} HC</p>
                    <span className={cn("mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(t.status))}>
                      {humanStatus(t.status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}