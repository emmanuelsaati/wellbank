import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ShieldCheck, WifiOff } from "lucide-react";
import { LogoMark } from "@/components/Logo";

/**
 * Mobile entry: an opening animation that resolves into sign in / sign up.
 * This is the only surface a phone visitor sees before authenticating.
 */
export default function MobileEntry() {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), reduce ? 0 : 1500);
    return () => clearTimeout(t);
  }, [reduce]);

  const rise = (delay) => ({
    initial: { opacity: 0, y: reduce ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0.01 : 0.7, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col overflow-hidden bg-[#0B0F19] px-6 pt-safe text-white">
      <div className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-[#F337A8]/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#152139] blur-2xl" />

      <header className="relative z-10 flex items-center justify-between pt-6">
        <motion.span {...rise(0.1)} className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/50">
          Sierra Leone
        </motion.span>
        <motion.span {...rise(0.1)} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-medium text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Secure PWA
        </motion.span>
      </header>

      <main className="relative z-10 flex flex-1 flex-col justify-center">
        <div className="relative mb-8 flex items-center">
          <span className="wb-ring absolute left-0 h-16 w-16 rounded-full border border-[#F337A8]/60" />
          <motion.div
            initial={{ scale: reduce ? 1 : 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: reduce ? 0.01 : 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <LogoMark className="h-16 w-16" />
          </motion.div>
        </div>

        <motion.h1
          {...rise(0.35)}
          className="font-heading text-[2.35rem] font-extrabold leading-[1.06] tracking-[-0.035em]"
        >
          Healthcare
          <br />
          shouldn't wait
          <br />
          <span className="text-[#F337A8]">for payday.</span>
        </motion.h1>

        <motion.p {...rise(0.55)} className="mt-4 max-w-[19rem] text-[15px] leading-relaxed text-white/60">
          Your Health Payment Account, Health Credits and verified providers — in one place.
        </motion.p>

        <motion.div {...rise(0.7)} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#F337A8]" /> Bank-grade records
          </span>
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-[#F337A8]" /> Works on low bandwidth
          </span>
        </motion.div>
      </main>

      <motion.div
        {...rise(0.85)}
        className="relative z-10 flex flex-col gap-3 pb-safe pt-8"
        style={{ visibility: ready ? "visible" : "hidden" }}
      >
        <Link
          to="/register"
          className="wb-tap flex w-full items-center justify-center gap-2 rounded-xl bg-[#F337A8] px-5 py-4 text-[15px] font-semibold text-white shadow-[0_12px_30px_-10px_rgba(243,55,168,0.8)] transition active:scale-[0.99]"
        >
          Create your account <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          to="/login"
          className="wb-tap flex w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-5 py-4 text-[15px] font-semibold text-white backdrop-blur transition active:scale-[0.99]"
        >
          Sign in
        </Link>
        <p className="pt-1 text-center text-[11px] leading-relaxed text-white/40">
          By continuing you accept the Wellbank terms and privacy notice.
          <br />
          Wellbank is not an insurance company.
        </p>
      </motion.div>
    </div>
  );
}