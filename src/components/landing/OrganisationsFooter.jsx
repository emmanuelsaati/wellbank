import React from "react";
import { Link } from "react-router-dom";
import { Building2, Wallet, Stethoscope, LockKeyhole } from "lucide-react";
import { LOGO_URL } from "@/lib/brand";

const FEATURES = [
  { icon: Building2, title: "Bulk enrolment", body: "Import your roster with an enrolment code." },
  { icon: Wallet, title: "Contributions", body: "Schedules, records and reconciliation." },
  { icon: Stethoscope, title: "Provider network", body: "Verified facilities, agreed rates." },
  { icon: LockKeyhole, title: "Privacy controls", body: "Aggregate reporting by default." },
];

export default function OrganisationsFooter() {
  return (
    <>
      <section id="for-organisations" className="px-3 py-6 sm:px-5">
        <div className="mx-auto grid max-w-[1320px] gap-10 rounded-[28px] bg-[#F1EEE8] p-7 sm:p-12 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
              Sponsor cover for your team.
            </h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-secondary/75">
              Employers, universities and institutions fund accounts for their people and see aggregate use, without exposing anyone's medical details.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/register" className="rounded-full bg-secondary px-7 py-3.5 text-sm font-bold text-white">Register an organisation</Link>
              <Link to="/login" className="rounded-full border border-secondary/25 px-7 py-3.5 text-sm font-bold text-secondary">Partner sign in</Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl bg-white p-5">
                <f.icon className="h-5 w-5 text-[#b10076]" />
                <p className="mt-3 text-sm font-bold text-secondary">{f.title}</p>
                <p className="mt-1 text-xs text-secondary/65">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-10 bg-secondary py-12 text-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 sm:px-8 md:flex-row md:justify-between">
          <div className="max-w-sm">
            <img src={LOGO_URL} alt="Wellbank" className="h-9 w-auto brightness-0 invert" />
            <p className="mt-4 text-xs leading-relaxed text-white/55">
              Wellbank provides Health Payment Accounts and Health Credits. It is not an insurance company and does not provide medical diagnosis.
            </p>
          </div>
          <div className="flex gap-14 text-sm">
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Product</p>
              <a href="#benefits" className="block text-white/75 hover:text-white">Benefits</a>
              <a href="#how" className="block text-white/75 hover:text-white">How it works</a>
              <a href="#healthcare" className="block text-white/75 hover:text-white">Healthcare</a>
            </div>
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Account</p>
              <Link to="/login" className="block text-white/75 hover:text-white">Log in</Link>
              <Link to="/register" className="block text-white/75 hover:text-white">Create account</Link>
              <Link to="/agents" className="block text-white/75 hover:text-white">Find an agent</Link>
            </div>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-[1240px] px-5 text-[11px] text-white/40 sm:px-8">
          © {new Date().getFullYear()} Wellbank · Freetown, Sierra Leone
        </p>
      </footer>
    </>
  );
}