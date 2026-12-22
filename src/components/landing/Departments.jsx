import React from "react";
import { Link } from "react-router-dom";
import { HeartPulse, Baby, Pill, Stethoscope, FlaskConical, Activity, Home, Users } from "lucide-react";

const DEPTS = [
  { icon: Users, name: "Men's Health", body: "Screening, hormonal health, mental wellbeing and follow-up." },
  { icon: HeartPulse, name: "Women's Health", body: "Fertility, menstrual health, pregnancy, menopause and screening." },
  { icon: Baby, name: "KidsCare", body: "Paediatric consultations, newborn care, immunisation and growth." },
  { icon: Pill, name: "Specialised Pharmacy", body: "Chronic disease medicines and prescription refills from verified pharmacies." },
  { icon: Stethoscope, name: "Clinics & Specialists", body: "General practice, dental, eye care, cardiology and referrals." },
  { icon: FlaskConical, name: "Diagnostics & Testing", body: "Blood tests, screening, imaging and home sample collection." },
  { icon: Activity, name: "Treatments & Therapies", body: "Physiotherapy, nutrition and mental health therapy." },
  { icon: Home, name: "Home Healthcare", body: "Home nursing, medication delivery and elderly care." },
];

export default function Departments() {
  return (
    <section id="healthcare" className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-20">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-end">
        <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
          One place for the care you need.
        </h2>
        <p className="text-lg leading-relaxed text-secondary/75">
          A curated healthcare marketplace of verified partner pharmacies, clinics and diagnostic centres. Only approved services are listed.
        </p>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {DEPTS.map((d) => (
          <Link key={d.name} to="/register" className="group rounded-[24px] bg-[#F1EEE8] p-6 transition hover:bg-secondary hover:text-white">
            <d.icon className="h-7 w-7 text-[#b10076] group-hover:text-[#ff8ccd]" strokeWidth={1.6} />
            <h3 className="mt-6 font-heading text-lg font-bold">{d.name}</h3>
            <p className="mt-2 text-sm leading-relaxed opacity-75">{d.body}</p>
          </Link>
        ))}
      </div>
      <p className="mt-5 text-xs text-slate-500">
        Wellbank connects you to licensed providers. It does not diagnose or prescribe, and in an emergency go to your nearest facility.
      </p>
    </section>
  );
}