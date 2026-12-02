import React, { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ScanLine,
  Wallet,
  ShieldCheck,
  CheckCircle2,
  Building2,
  Stethoscope,
  LockKeyhole,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import Logo from "@/components/Logo";
import { LOGO_URL } from "@/lib/brand";

const steps = [
  {
    icon: Wallet,
    title: "Fund your account",
    body: "Your employer, school or you contribute into a Health Payment Account — clearly recorded, never guessed.",
  },
  {
    icon: ScanLine,
    title: "Get verified at the clinic",
    body: "Show your Wellbank ID. A verified provider confirms your cover in seconds — no paperwork.",
  },
  {
    icon: CheckCircle2,
    title: "Receive a digital receipt",
    body: "Every credit movement is ledgered. You and your sponsor see the same records.",
  },
];

export default function Landing() {
  const [session, setSession] = useState({ checked: false, authed: false });

  useEffect(() => {
    let alive = true;
    base44.auth
      .isAuthenticated()
      .then((ok) => alive && setSession({ checked: true, authed: ok }))
      .catch(() => alive && setSession({ checked: true, authed: false }));
    return () => {
      alive = false;
    };
  }, []);

  if (!session.checked) {
    return (
      <div className="wb-navy flex min-h-screen items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#F337A8]" />
      </div>
    );
  }
  if (session.authed) return <Navigate to="/app" replace />;

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-secondary">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-4 sm:h-20 sm:px-8">
          <img src={LOGO_URL} alt="Wellbank" className="h-9 w-auto sm:h-11" draggable={false} />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#how" className="transition hover:text-secondary">How it works</a>
            <a href="#plans" className="transition hover:text-secondary">Plans</a>
            <a href="#for-organisations" className="transition hover:text-secondary">For organisations</a>
            <Link to="/agents" className="transition hover:text-secondary">Find an agent</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-secondary transition hover:bg-slate-100 sm:px-4">
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-[#F337A8] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(243,55,168,0.9)] transition hover:bg-[#d92a93]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="wb-grid-bg relative overflow-hidden">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-14 sm:gap-16 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F337A8]/25 bg-[#FCE8F4] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b10076]">
              Health financing · Sierra Leone
            </span>
            <h1 className="mt-5 font-heading text-[2.45rem] font-extrabold leading-[1.03] tracking-[-0.04em] sm:mt-6 sm:text-[3.4rem] sm:leading-[1.02]">
              Healthcare shouldn't
              <br />
              wait for <span className="text-[#F337A8]">payday.</span>
            </h1>
            <p className="mt-5 max-w-[34rem] text-base leading-relaxed text-slate-600 sm:mt-6 sm:text-lg">
              Wellbank gives workers, students and families a Health Payment Account — funded by an
              employer, an institution or yourself — with Health Credits you can use at verified
              healthcare providers.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F337A8] px-6 py-4 text-sm font-semibold text-white shadow-[0_16px_36px_-16px_rgba(243,55,168,0.95)] transition hover:bg-[#d92a93] sm:w-auto"
              >
                Open your account <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-6 py-4 text-sm font-semibold text-secondary transition hover:border-slate-400 sm:w-auto"
              >
                See how it works
              </a>
            </div>
            <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-slate-200 pt-7">
              {[
                ["Employer", "Sponsored cover"],
                ["Institution", "Student plans"],
                ["Individual", "Self-funded"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-heading text-sm font-bold text-secondary">{k}</dt>
                  <dd className="text-xs text-slate-500">{v}</dd>
                </div>
              ))}
            </dl>
          </motion.div>

          {/* Account card visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="wb-navy relative overflow-hidden rounded-[1.5rem] p-7 shadow-[0_30px_70px_-30px_rgba(21,33,57,0.55)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                    Health Payment Account
                  </p>
                  <p className="mt-3 font-heading text-5xl font-extrabold tracking-[-0.04em] text-white tnum">
                    1,240
                  </p>
                  <p className="mt-1 text-xs text-white/50">Health Credits available</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Active
                </span>
              </div>

              <div className="mt-7 space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                {[
                  ["Reserved for authorisation", "180 HC"],
                  ["Used this year", "320 HC"],
                  ["Released monthly", "130 HC"],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="text-white/55">{label}</span>
                    <span className="font-medium text-white tnum">{value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between rounded-xl bg-[#F337A8] px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <ScanLine className="h-5 w-5 text-white" />
                  <span className="text-sm font-semibold text-white">Show Wellbank ID</span>
                </div>
                <ArrowRight className="h-4 w-4 text-white/80" />
              </div>
            </div>

            <div className="absolute -bottom-7 -left-6 hidden rounded-xl border border-slate-200 bg-white p-4 shadow-lg sm:block">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50">
                  <ShieldCheck className="h-4.5 w-4.5 text-emerald-600" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-secondary">Verified provider</p>
                  <p className="text-[11px] text-slate-500">Choithram Hospital · Freetown</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-slate-200 bg-slate-50/60 py-14 sm:py-20">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b10076]">How it works</p>
            <h2 className="mt-3 font-heading text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
              Three steps between you and care
            </h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="wb-card p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCE8F4]">
                    <s.icon className="h-5 w-5 text-[#b10076]" />
                  </span>
                  <span className="font-heading text-2xl font-extrabold text-slate-200 tnum">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-6 font-heading text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="py-14 sm:py-20">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b10076]">Plans</p>
              <h2 className="mt-3 font-heading text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                Benefits in plain language
              </h2>
              <p className="mt-3 text-slate-600">
                Plans and credit grants are configured by Wellbank operations, so what you see is always
                current. Sign in to see the plan attached to your account.
              </p>
            </div>
            <Link to="/register" className="inline-flex items-center gap-2 text-sm font-semibold text-[#b10076]">
              Compare all plans <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <PlanCards />
        </div>
      </section>

      {/* Organisations */}
      <section id="for-organisations" className="wb-navy py-14 sm:py-20">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-12">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#ffafd3]">For organisations</p>
            <h2 className="mt-3 font-heading text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
              Sponsor cover for your team
            </h2>
            <p className="mt-4 max-w-xl leading-relaxed text-white/60">
              Employers, universities and institutions fund Health Payment Accounts for their people.
              Import your roster, set contribution schedules and see aggregate utilisation — without
              exposing anyone's medical details.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F337A8] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#d92a93]"
              >
                Register an organisation <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Partner sign in
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Building2, title: "Bulk enrolment", body: "CSV import with column mapping." },
              { icon: Wallet, title: "Contributions", body: "Schedules, records and reconciliation." },
              { icon: Stethoscope, title: "Provider network", body: "Verified facilities, negotiated rates." },
              { icon: LockKeyhole, title: "Privacy controls", body: "Aggregate reporting by default." },
            ].map((f) => (
              <div key={f.title} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
                <f.icon className="h-5 w-5 text-[#ffafd3]" />
                <p className="mt-4 text-sm font-semibold text-white">{f.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-white/50">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo size="sm" />
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Wellbank provides Health Payment Accounts and Health Credits. It is not an insurance
              company and does not provide medical diagnosis.
            </p>
          </div>
          <div className="flex gap-10 text-sm sm:gap-16">
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Product</p>
              <a href="#how" className="block text-slate-600 hover:text-secondary">How it works</a>
              <a href="#plans" className="block text-slate-600 hover:text-secondary">Plans</a>
              <a href="#for-organisations" className="block text-slate-600 hover:text-secondary">Organisations</a>
            </div>
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Account</p>
              <Link to="/login" className="block text-slate-600 hover:text-secondary">Sign in</Link>
              <Link to="/register" className="block text-slate-600 hover:text-secondary">Create account</Link>
              <Link to="/agents" className="block text-slate-600 hover:text-secondary">Find a community agent</Link>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-[1180px] px-5 text-[11px] text-slate-400 sm:px-8">
          © {new Date().getFullYear()} Wellbank · Freetown, Sierra Leone
        </div>
      </footer>
    </div>
  );
}

function PlanCards() {
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["wb-landing-plans"],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter(
        { status: "active" },
        { sort: "monthly_price", limit: 6 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  if (isLoading) {
    return (
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
        ))}
      </div>
    );
  }

  if (!plans.length) {
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
        <p className="font-heading text-sm font-bold text-secondary">Plans are being configured</p>
        <p className="mt-1 text-sm text-slate-500">
          Wellbank operations publish plans from the pricing studio. Create an account to be notified.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-10 grid gap-6 md:grid-cols-3">
      {plans.slice(0, 3).map((p) => (
        <div
          key={p.id}
          className={`flex flex-col rounded-2xl border p-7 ${
            p.audience === "employer"
              ? "border-secondary/20 bg-secondary text-white"
              : "border-slate-200 bg-white"
          }`}
        >
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
              p.audience === "employer" ? "text-[#ffafd3]" : "text-[#b10076]"
            }`}
          >
            {p.audience === "employer" ? "For organisations" : p.audience === "student" ? "For students" : "For individuals"}
          </p>
          <h3 className={`mt-2 font-heading text-xl font-bold ${p.audience === "employer" ? "text-white" : "text-secondary"}`}>
            {p.name}
          </h3>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className={`font-heading text-3xl font-extrabold tracking-[-0.03em] tnum ${p.audience === "employer" ? "text-white" : "text-secondary"}`}>
              {p.currency || "NLe"} {Math.round(p.monthly_price || 0).toLocaleString("en-US")}
            </span>
            <span className={`text-xs ${p.audience === "employer" ? "text-white/50" : "text-slate-500"}`}>
              /month{p.audience === "employer" ? " per member" : ""}
            </span>
          </div>
          <p className={`mt-2 text-[12px] leading-relaxed ${p.audience === "employer" ? "text-white/55" : "text-slate-500"}`}>
            {p.credit_grant} Health Credits per year, released {p.release === "annual" ? "annually" : "monthly"}.
          </p>
          <ul className="mt-5 flex-1 space-y-2">
            {(p.service_rules || []).slice(0, 4).map((r) => (
              <li key={r.category} className="flex items-center justify-between gap-2 text-[12px]">
                <span className={p.audience === "employer" ? "text-white/70" : "text-slate-600"}>{r.category}</span>
                <span className={`font-semibold tnum ${p.audience === "employer" ? "text-white" : "text-secondary"}`}>
                  {r.credits} HC
                </span>
              </li>
            ))}
          </ul>
          <Link
            to="/register"
            className={`mt-6 inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-3.5 text-[13px] font-semibold transition ${
              p.audience === "employer"
                ? "bg-[#F337A8] text-white hover:bg-[#d92a93]"
                : "bg-secondary text-white hover:bg-[#1e2c4a]"
            }`}
          >
            Choose {p.name} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ))}
    </div>
  );
}