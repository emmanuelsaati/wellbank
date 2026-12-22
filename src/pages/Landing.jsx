import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import LandingHeader from "@/components/landing/LandingHeader";
import Hero from "@/components/landing/Hero";
import YouveGotThis from "@/components/landing/YouveGotThis";
import HowItWorks from "@/components/landing/HowItWorks";
import CostCalculator from "@/components/landing/CostCalculator";
import StartWithYou from "@/components/landing/StartWithYou";
import Personas from "@/components/landing/Personas";
import Concierge from "@/components/landing/Concierge";
import Departments from "@/components/landing/Departments";
import PlanCards from "@/components/landing/PlanCards";
import OrganisationsFooter from "@/components/landing/OrganisationsFooter";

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
      <div className="flex min-h-screen items-center justify-center bg-secondary">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#F337A8]" />
      </div>
    );
  }
  if (session.authed) return <Navigate to="/app" replace />;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FBF9F6] text-secondary">
      <LandingHeader />
      <Hero />
      <YouveGotThis />
      <HowItWorks />
      <CostCalculator />
      <StartWithYou />
      <Personas />
      <Concierge />
      <Departments />
      <section className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-20">
        <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
          Plans in plain language.
        </h2>
        <p className="mt-3 max-w-xl text-lg text-secondary/70">
          Set by Wellbank operations, so what you see here is always current.
        </p>
        <PlanCards />
      </section>
      <OrganisationsFooter />
    </div>
  );
}