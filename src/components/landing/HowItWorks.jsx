import React from "react";
import { Sparkles, ShieldCheck, Stethoscope } from "lucide-react";

const STEPS = [
  { icon: Sparkles, title: "Build your benefits", body: "We help you find the plan you want and tweak the benefits so it fits your needs. Fund it yourself, or through an employer or school." },
  { icon: ShieldCheck, title: "Book your visit", body: "Show your Wellbank ID. A verified provider confirms your cover in seconds, with no paperwork." },
  { icon: Stethoscope, title: "Go with confidence", body: "A set amount for covered care. You see your benefit and estimated cost before the visit so you walk in knowing." },
];

export default function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8 sm:py-24">
      <h2 className="text-center font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
        How Wellbank works.
      </h2>
      <div className="mt-14 space-y-12">
        {STEPS.map((s) => (
          <div key={s.title} className="grid items-center gap-5 sm:grid-cols-[96px_1fr_1.3fr] sm:gap-8">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-200/70 text-secondary/70">
              <s.icon className="h-9 w-9" strokeWidth={1.4} />
            </span>
            <h3 className="font-heading text-2xl font-extrabold text-secondary">{s.title}</h3>
            <p className="text-lg leading-relaxed text-secondary/75">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}