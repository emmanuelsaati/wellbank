import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { LOGO_URL } from "@/lib/brand";

/**
 * Native-style launch screen: the Wellbank lock-up rises out of black,
 * a pink glow breathes behind it, then a loading bar sweeps and the
 * screen fades away.
 */
export default function LaunchSplash({ onDone, duration = 2100 }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), Math.max(duration - 400, 600));
    const finish = setTimeout(() => onDone?.(), duration);
    return () => {
      clearTimeout(fade);
      clearTimeout(finish);
    };
  }, [duration, onDone]);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black"
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      style={{ pointerEvents: leaving ? "none" : "auto" }}
      aria-label="Wellbank is starting"
      role="status"
    >
      <div className="relative flex items-center justify-center">
        <motion.span
          className="absolute h-44 w-44 rounded-full bg-[#FF3590]/30 blur-3xl"
          animate={{ scale: [0.85, 1.2, 0.95], opacity: [0.35, 0.75, 0.45] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="relative rounded-2xl bg-white px-6 py-5 shadow-2xl"
          initial={{ opacity: 0, scale: 0.88, filter: "blur(12px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        >
          <img
            src={LOGO_URL}
            alt="Wellbank"
            className="w-[230px] max-w-[68vw] select-none"
            draggable={false}
          />
        </motion.div>
      </div>

      <motion.div
        className="mt-10 h-[3px] w-32 overflow-hidden rounded-full bg-white/10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.4 }}
      >
        <motion.span
          className="block h-full rounded-full bg-[#FF3590]"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: Math.max(duration - 700, 500) / 1000, ease: "easeInOut" }}
        />
      </motion.div>

      <motion.p
        className="mt-5 text-[10px] font-semibold uppercase tracking-[0.34em] text-white/35"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8, duration: 0.5 }}
      >
        Health Payment Account
      </motion.p>
    </motion.div>
  );
}