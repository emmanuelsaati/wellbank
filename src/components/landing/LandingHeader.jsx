import React from "react";
import { Link } from "react-router-dom";
import { LOGO_URL } from "@/lib/brand";

export default function LandingHeader() {
  return (
    <header className="sticky top-0 z-40 bg-secondary shadow-[0_12px_30px_-18px_rgba(0,0,0,0.6)]">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-4 sm:h-[68px] sm:px-8">
        <Link to="/" aria-label="Wellbank">
          <img src={LOGO_URL} alt="Wellbank" className="h-8 w-auto brightness-0 invert sm:h-10" draggable={false} />
        </Link>
        <nav className="hidden items-center gap-9 text-[15px] font-medium text-white/80 lg:flex">
          <a href="#benefits" className="transition hover:text-white">Benefits</a>
          <a href="#how" className="transition hover:text-white">How It Works</a>
          <a href="#healthcare" className="transition hover:text-white">Healthcare</a>
          <a href="#for-organisations" className="italic transition hover:text-white">For Employers</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-5">
          <Link to="/login" className="px-2 text-[15px] font-medium text-white/80 transition hover:text-white">
            Log in
          </Link>
          <Link
            to="/register"
            className="rounded-full bg-[#F337A8] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#ff5bbd] sm:px-6 sm:py-3 sm:text-[15px]"
          >
            Build my benefits
          </Link>
        </div>
      </div>
    </header>
  );
}