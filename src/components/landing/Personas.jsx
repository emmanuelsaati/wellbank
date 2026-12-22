import React from "react";
import { Link } from "react-router-dom";
import { IMG } from "@/lib/landingImages";
import useLandingPlans from "@/hooks/useLandingPlans";

const PEOPLE = [
  { name: "Euphraim", img: IMG.marco, quote: "If I get hurt on a run, I lose the income and the month." },
  { name: "Isha", img: IMG.keisha, quote: "I haven't seen a dentist in three years, and I squint at every client's phone." },
  { name: "Fatmata", img: IMG.diane, quote: "I'm used to great benefits. I want strong cover for the care I actually use." },
];

export default function Personas() {
  const { data: plans = [] } = useLandingPlans();
  return (
    <section className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-20">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-end">
        <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-6xl">
          Different benefits.
        </h2>
        <p className="text-lg leading-relaxed text-secondary/75">
          Meet Euphraim, Isha and Fatmata. They each chose the benefits that mattered to them and a budget that worked for their life.
        </p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {PEOPLE.map((p, i) => {
          const plan = plans[i % Math.max(plans.length, 1)];
          return (
            <div key={p.name} className="overflow-hidden rounded-[28px] bg-[#F1EEE8]">
              <div className="relative h-64">
                <img src={p.img} alt={p.name} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-secondary/90 via-secondary/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="font-heading text-xl font-extrabold">{p.name}'s benefits</p>
                  <p className="mt-1 text-sm text-white/85">"{p.quote}"</p>
                </div>
              </div>
              <div className="p-5 text-secondary">
                {plan ? (
                  <>
                    <p className="font-heading text-base font-bold">{plan.name}</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-secondary/75">
                      {(plan.service_rules || []).slice(0, 3).map((r) => (
                        <li key={r.category}>{r.category}: {r.credits} HC</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-sm text-secondary/70">Plans are being configured.</p>
                )}
                <Link to="/register" className="mt-4 inline-block text-sm font-bold text-[#b10076]">Build mine →</Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}