import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { IMG } from "@/lib/landingImages";

const ASKS = [
  "Can I keep my doctor?",
  "What will I pay before I go?",
  "What happens if I change jobs?",
  "How do I add my family?",
];

export default function Concierge() {
  return (
    <section className="px-3 py-6 sm:px-5">
      <div className="mx-auto grid max-w-[1320px] gap-8 overflow-hidden rounded-[28px] bg-secondary p-5 sm:p-10 lg:grid-cols-2 lg:gap-14">
        <div className="relative">
          <img src={IMG.concierge} alt="" className="h-[360px] w-full rounded-3xl object-cover sm:h-[480px]" />
          <div className="absolute -bottom-3 left-4 right-4 rounded-2xl bg-[#0d1626] p-4 text-white sm:left-10 sm:right-0">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-[#ff8ccd]" />
              <div>
                <p className="text-sm font-bold">Wellbank Help</p>
                <p className="text-xs text-white/60">Your care guide</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-center text-white">
          <h2 className="font-heading text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
            <span className="italic text-[#ff8ccd]">Finally,</span> benefits you can actually use.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white/75">
            Wellbank doesn't just design your benefits. It helps you use them, from finding a verified provider to seeing what you will pay.
          </p>
          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Try asking</p>
          <div className="mt-2 divide-y divide-white/15 border-y border-white/15">
            {ASKS.map((a) => (
              <Link key={a} to="/register" className="flex items-center justify-between py-4 text-lg font-semibold transition hover:text-[#ff8ccd]">
                "{a}" <ArrowRight className="h-5 w-5 text-[#ff8ccd]" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}