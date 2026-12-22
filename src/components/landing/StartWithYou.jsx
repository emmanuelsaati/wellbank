import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import useLandingPlans from "@/hooks/useLandingPlans";

const QUESTIONS = [
  { q: "How often do you see a doctor?", options: ["Once or twice a year", "Every few months", "Often, and for my family too"] },
  { q: "How much do you want to pay each month?", options: ["As little as possible", "A moderate amount", "More, for stronger cover"] },
  { q: "What matters most?", options: ["Everyday care", "Medicines", "Emergencies and hospital"] },
];

export default function StartWithYou() {
  const { data: plans = [] } = useLandingPlans();
  const [answers, setAnswers] = useState({});
  const consumer = plans.filter((p) => p.audience !== "employer");
  const list = consumer.length ? consumer : plans;
  const budget = answers[1];
  const idx = budget === 0 ? 0 : budget === 2 ? list.length - 1 : Math.floor((list.length - 1) / 2);
  const pick = list[Math.max(0, idx)];

  return (
    <section className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-20">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
        <h2 className="font-heading text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] text-secondary sm:text-6xl">
          Start with you.<br />Build from there.
        </h2>
        <p className="text-lg leading-relaxed text-secondary/75">
          Tell us what matters to you, how you use care, and how much you want to pay each month. We turn your answers into a plan built around you.
        </p>
      </div>
      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          {QUESTIONS.map((item, qi) => (
            <div key={item.q} className="rounded-[28px] bg-[#F1EEE8] p-6">
              <p className="text-sm text-secondary/70">
                <span className="mr-2 text-xs text-slate-400">0{qi + 1}</span>
                {item.q}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {item.options.map((o, oi) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                    className={`rounded-full border px-4 py-2.5 text-left text-sm font-semibold transition ${
                      answers[qi] === oi
                        ? "border-secondary bg-secondary text-white"
                        : "border-secondary/20 text-secondary hover:border-secondary"
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-[28px] bg-secondary p-7 text-white sm:p-9">
          <h3 className="font-heading text-3xl font-extrabold">Your benefits</h3>
          {pick ? (
            <>
              <p className="mt-2 text-sm text-white/60">
                We suggest {pick.name} at {pick.currency || "NLe"} {Math.round(pick.monthly_price || 0).toLocaleString("en-US")} a month.
              </p>
              <ul className="mt-6 space-y-4">
                <li className="flex gap-3 text-[15px]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#ff8ccd]" />
                  <span><b>{pick.credit_grant} Health Credits</b> every year, released {pick.release === "annual" ? "annually" : "monthly"}.</span>
                </li>
                {(pick.service_rules || []).slice(0, 4).map((r) => (
                  <li key={r.category} className="flex gap-3 text-[15px]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#ff8ccd]" />
                    <span><b>{r.category}</b> <span className="text-white/65">{r.credits} HC per visit</span></span>
                  </li>
                ))}
              </ul>
              <Link to="/register" className="mt-8 inline-flex rounded-full bg-[#F337A8] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#ff5bbd]">
                Choose {pick.name}
              </Link>
            </>
          ) : (
            <p className="mt-3 text-sm text-white/60">Plans are being configured by Wellbank.</p>
          )}
        </div>
      </div>
    </section>
  );
}