import React from "react";
import { Link } from "react-router-dom";
import { Smartphone, CircleDollarSign, WalletCards, Sparkles } from "lucide-react";

const CARDS = [
  { icon: Smartphone, title: "Care that comes to you.", body: "Verified clinics, labs and pharmacies in one place, for everyday health needs." },
  { icon: CircleDollarSign, title: "Limited to what you need, so you pay less.", body: "Each benefit pays a known amount for covered care, so you always know what you get." },
  { icon: WalletCards, title: "Yours to keep, wherever you work.", body: "You own your account, so it stays with you from job to job." },
  { icon: Sparkles, title: "Clear records, every time.", body: "Every credit movement is ledgered. You and your sponsor see the same receipts." },
];

export default function YouveGotThis() {
  return (
    <section id="benefits" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
          You've <span className="italic text-[#F337A8]">got this.</span>
        </h2>
        <Link to="/register" className="rounded-full bg-secondary px-7 py-3.5 text-sm font-bold text-white transition hover:bg-secondary/90">
          Learn more
        </Link>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.title} className="rounded-[28px] bg-[#F1EEE8] p-7">
            <c.icon className="h-8 w-8 text-secondary/70" strokeWidth={1.5} />
            <h3 className="mt-8 font-heading text-lg font-bold leading-snug text-secondary">{c.title}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-secondary/75">{c.body}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-slate-500">
        Wellbank provides Health Payment Accounts and Health Credits. It is not an insurance company.
      </p>
    </section>
  );
}