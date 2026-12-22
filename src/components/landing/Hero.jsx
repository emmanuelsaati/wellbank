import React from "react";
import { Link } from "react-router-dom";
import { IMG } from "@/lib/landingImages";

export default function Hero() {
  return (
    <section className="px-3 pt-3 sm:px-5 sm:pt-5">
      <div className="relative mx-auto min-h-[460px] max-w-[1320px] overflow-hidden rounded-[28px] bg-secondary sm:min-h-[560px]">
        <img src={IMG.hero} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-secondary via-secondary/85 to-secondary/10 max-sm:bg-gradient-to-t max-sm:from-secondary max-sm:via-secondary/70 max-sm:to-transparent" />
        <div className="relative flex min-h-[460px] flex-col justify-end px-6 pb-10 sm:min-h-[560px] sm:justify-center sm:px-14 sm:pb-0">
          <p className="font-heading text-3xl font-bold italic text-[#ff8ccd] sm:text-5xl">Finally,</p>
          <h1 className="mt-1 max-w-xl font-heading text-[2.4rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-white sm:text-6xl">
            health cover on your side.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/75 sm:text-xl">
            Health credits you own, built for your health, that pay a set amount for covered care.
          </p>
          <Link
            to="/register"
            className="mt-8 inline-flex w-fit items-center rounded-full bg-[#F337A8] px-8 py-4 text-base font-bold text-white transition hover:bg-[#ff5bbd]"
          >
            Get my benefits
          </Link>
        </div>
      </div>
    </section>
  );
}