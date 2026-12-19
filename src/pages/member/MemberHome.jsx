import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Stethoscope,
  Pill,
  CalendarClock,
  ShieldCheck,
  ArrowDownToLine,
  Plus,
  HeartPulse,
  Users,
  ChevronRight,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { money, hc, fmtDate, fmtDateTime, rows, planPrice } from "@/lib/wb";
import Greeting from "@/components/dash/Greeting";
import BalanceCard from "@/components/dash/BalanceCard";
import QuickActions from "@/components/dash/QuickActions";
import SpotlightCard from "@/components/dash/SpotlightCard";
import ActivityList from "@/components/dash/ActivityList";
import MobileMoneyDialog from "@/components/money/MobileMoneyDialog";
import { SectionHeading } from "@/components/PageBits";

const ACTIONS = [
  { label: "Pay Provider", icon: Stethoscope, to: "/app/healthcare" },
  { label: "Buy Medicine", icon: Pill, to: "/app/healthcare" },
  { label: "Book Appointment", icon: CalendarClock, to: "/app/request-care" },
  { label: "Health Plans", icon: ShieldCheck, to: "/app/plans" },
];

export default function MemberHome() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [topUp, setTopUp] = useState(false);

  const member = session?.member;
  const hpa = session?.hpa;
  const summary = session?.summary || { available: 0, reserved: 0, used: 0, granted: 0 };
  const email = session?.user?.email;
  const value = (summary.available || 0) * (hpa?.credit_value_nle || 1);

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-plans"],
    queryFn: async () =>
      rows(await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 20 })),
    refetchOnWindowFocus: true,
  });

  const myPlan = plans.find((p) => p.id === hpa?.plan_id || p.name === hpa?.plan_name);
  const feePct = myPlan?.transaction_fee_pct ?? 10;
  const pricesUpdated = plans.reduce(
    (latest, p) => (p.updated_date && p.updated_date > latest ? p.updated_date : latest),
    ""
  );

  const { data: announcements = [] } = useQuery({
    queryKey: ["wb-announcements"],
    queryFn: async () => {
      const list = rows(
        await base44.entities.Announcement.filter({ status: "published" }, { sort: "-created_date", limit: 10 })
      );
      return list.filter((a) => ["all", "member"].includes(a.audience));
    },
  });
  const spotlight = announcements[0];

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-member-tx", email],
    queryFn: async () =>
      rows(await base44.entities.Transaction.filter({ member_email: email }, { sort: "-created_date", limit: 4 })),
    enabled: !!email,
  });

  const { data: topups = [] } = useQuery({
    queryKey: ["wb-member-topups", email],
    queryFn: async () =>
      rows(
        await base44.entities.MonimePayment.filter(
          { user_email: email, status: "completed", purpose: "member_topup" },
          { sort: "-created_date", limit: 4 }
        )
      ),
    enabled: !!email,
  });

  const activity = useMemo(() => {
    const care = txs.map((t) => ({
      id: `t-${t.id}`,
      at: t.created_date,
      icon: Stethoscope,
      title: t.service_label || t.category || "Care visit",
      meta: `${t.provider_name} · ${fmtDate(t.created_date)}`,
      amount: `−${money(t.total_value || 0)}`,
      to: `/app/transactions/${t.id}`,
    }));
    const ups = topups.map((p) => ({
      id: `p-${p.id}`,
      at: p.created_date,
      icon: ArrowDownToLine,
      title: "Top Up",
      meta: fmtDate(p.created_date),
      amount: `+${money(p.amount)}`,
      tone: "in",
    }));
    return [...care, ...ups].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 4);
  }, [txs, topups]);

  const refreshAfterPayment = () => {
    qc.invalidateQueries({ queryKey: SESSION_KEY });
    qc.invalidateQueries({ queryKey: ["wb-member-tx"] });
    qc.invalidateQueries({ queryKey: ["wb-member-topups"] });
    qc.invalidateQueries({ queryKey: ["wb-plans"] });
    qc.invalidateQueries({ queryKey: ["wb-notifications"] });
  };

  const firstName = (member?.full_name || session?.user?.full_name || "there").split(" ")[0];
  const pending = hpa?.status !== "active";

  return (
    <div className="space-y-6">
      <Greeting name={firstName} subtitle="Welcome back to Wellbank" />

      <BalanceCard
        label="Health Payment Account"
        caption="Available Balance"
        amount={money(value, hpa?.currency)}
        note={
          pending
            ? "Your account is awaiting activation"
            : `${hc(summary.available)} health credits · ${hpa?.plan_name || "No plan selected"}`
        }
        action={
          <button
            type="button"
            onClick={() => setTopUp(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[11.5px] font-bold text-[#E8267F]"
          >
            <Plus className="h-3.5 w-3.5" /> Top Up
          </button>
        }
      />

      <QuickActions items={ACTIONS} allTo="/app/plans" allLabel="See All" />

      <Link
        to="/app/family"
        className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDEBF5] text-[#E8267F]">
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold text-secondary">Family cover</p>
          <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
            Add your family and choose a plan for each person
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
      </Link>

      <SpotlightCard
        title={spotlight?.title || "Wellbank Day"}
        body={spotlight?.body || "Free basic health checkup for all members"}
        to="/app/healthcare"
        cta="Learn More"
        icon={HeartPulse}
      />

      <div>
        <SectionHeading
          title="Health Plans"
          action={
            <Link to="/app/plans" className="text-[11px] font-semibold text-[#E8267F]">
              See all
            </Link>
          }
        />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {plans.slice(0, 2).map((p) => (
            <Link key={p.id} to="/app/plans" className="rounded-2xl border border-slate-100 bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[12.5px] font-bold text-secondary">{p.name}</p>
                {(p.id === hpa?.plan_id || p.name === hpa?.plan_name) && (
                  <span className="shrink-0 rounded-full bg-[#FDEBF5] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-[#E8267F]">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[15px] font-extrabold text-[#E8267F] tnum">{planPrice(p)}</p>
              <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                {p.annual_ceiling ? `Up to ${money(p.annual_ceiling, p.currency)} cover` : p.description || "Everyday care cover"}
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] text-slate-400">
          Prices updated {pricesUpdated ? fmtDateTime(pricesUpdated) : "—"}
        </p>
      </div>

      <div>
        <SectionHeading
          title="Recent Activity"
          action={
            <Link to="/app/transactions" className="text-[11px] font-semibold text-[#E8267F]">
              See All
            </Link>
          }
        />
        <div className="mt-3">
          <ActivityList items={activity} empty="Your visits and top-ups will show here." />
        </div>
      </div>

      {pending && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11.5px] leading-relaxed text-amber-800">
          Your account is awaiting activation. Wellbank operations will confirm your enrolment and release your
          first credits.
        </div>
      )}

      <MobileMoneyDialog
        open={topUp}
        onOpenChange={setTopUp}
        purpose="member_topup"
        feePct={feePct}
        onPaid={refreshAfterPayment}
      />
    </div>
  );
}