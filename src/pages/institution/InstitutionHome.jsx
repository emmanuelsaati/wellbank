import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Copy, ArrowRight, ShieldAlert, Banknote, Activity } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate } from "@/lib/wb";
import { PageHeader, EmptyState, SectionHeading } from "@/components/PageBits";
import MetricCard from "@/components/MetricCard";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export default function InstitutionHome() {
  const { data: session } = useSession();
  const org = session?.org;

  const { data: members = [] } = useQuery({
    queryKey: ["wb-org-members", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Member.filter({ org_id: org.id }, { sort: "-created_date", limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const { data: contributions = [] } = useQuery({
    queryKey: ["wb-org-contributions", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Contribution.filter({ org_id: org.id }, { sort: "-created_date", limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const emails = members.map((m) => m.user_email);
  const { data: txs = [] } = useQuery({
    queryKey: ["wb-org-tx", emails.join(",")],
    queryFn: async () => {
      if (!emails.length) return [];
      const r = await base44.entities.Transaction.filter({ member_email: { $in: emails } }, { limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: emails.length > 0,
  });

  const active = members.filter((m) => m.status === "active");
  const received = contributions.filter((c) => ["received", "reconciled"].includes(c.status));
  const pending = contributions.filter((c) => c.status === "pending");
  const creditsUsed = txs.reduce((s, t) => s + (t.credits_consumed || 0), 0);

  if (!org) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="School & university" title="Set up your institution" />
        <EmptyState
          icon={GraduationCap}
          title="No institution linked yet"
          body="Complete your institution profile so you can sponsor students and fund their cover each term."
          action={
            <Link to="/onboarding">
              <Button className="bg-[#F337A8] hover:bg-[#d92a93]">Open setup</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="School & university portal"
        title={org.name}
        body={`${org.type} · ${org.city || "Sierra Leone"}`}
        action={<StatusPill status={org.status} />}
      />

      {org.status !== "active" && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-[12px] leading-relaxed text-amber-900">
            Your institution is awaiting Wellbank verification. Build your student roster now — cover activates once
            the sponsorship agreement is confirmed.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Students sponsored" value={members.length} hint={`${active.length} active`} tone="navy" />
        <MetricCard
          label="Funding due"
          value={money(pending.reduce((s, c) => s + (c.amount || 0), 0))}
          hint={`${pending.length} pending`}
        />
        <MetricCard
          label="Received"
          value={money(received.reduce((s, c) => s + (c.amount || 0), 0))}
          hint="Reconciled this term"
        />
        <MetricCard label="Credits used" value={`${hc(creditsUsed)} HC`} hint="Aggregate utilisation" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="wb-card p-5">
          <SectionHeading
            title="Student enrolment code"
            body="Students enter this when creating their Wellbank account so their cover is linked to your institution."
          />
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3.5">
            <span className="font-mono text-xl font-bold tracking-[0.22em] text-secondary">
              {org.enrollment_code || "—"}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto h-9"
              onClick={() => {
                navigator.clipboard?.writeText(org.enrollment_code || "");
                toast({ title: "Code copied" });
              }}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy
            </Button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Link
              to="/institution/students"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8]"
            >
              <p className="text-[12px] font-semibold text-secondary">Students</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Invite or import a roster</p>
            </Link>
            <Link
              to="/institution/contributions"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8]"
            >
              <p className="text-[12px] font-semibold text-secondary">Fee funding</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Record and reconcile funding</p>
            </Link>
            <Link
              to="/institution/reports"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8]"
            >
              <p className="text-[12px] font-semibold text-secondary">Reports</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Utilisation by service</p>
            </Link>
          </div>
        </div>

        <div className="wb-card p-5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-slate-400" />
            <p className="text-[13px] font-bold text-secondary">Student plan</p>
          </div>
          <p className="mt-2 font-heading text-base font-bold text-secondary">{org.plan_name || "No plan selected"}</p>
          <div className="mt-3 space-y-2 text-[12px] text-slate-600">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Per student</span>
              <span className="font-semibold tnum">{money(org.per_member_contribution || 0)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Schedule</span>
              <span className="font-semibold capitalize">{org.contribution_schedule || "monthly"}</span>
            </div>
            <div className="flex justify-between">
              <span>Monthly total</span>
              <span className="font-semibold tnum">{money((org.per_member_contribution || 0) * active.length)}</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <SectionHeading
          title="Recently joined"
          action={
            <Link
              to="/institution/students"
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#b10076]"
            >
              All students <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="mt-3">
          {members.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No students yet"
              body="Add students individually or import your roster to get started."
            />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {members.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">{m.full_name}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {m.user_email}
                      {m.employment_ref ? ` · ${m.employment_ref}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-[11px] text-slate-400 sm:inline">{fmtDate(m.effective_date)}</span>
                    <StatusPill status={m.status} dot={false} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        You see aggregate utilisation only. Individual medical details are never shared with schools or universities.
      </div>
    </div>
  );
}