import React from "react";
import { cn } from "@/lib/utils";

/**
 * Wellbank symbol mark: two mirrored leaf forms in Wellbank pink with the
 * negative-space "W" wave held between them.
 */
export function LogoMark({ className, tone = "pink" }) {
  const accent = tone === "mono" ? "currentColor" : "#F337A8";
  const wave = tone === "mono" ? "#FFFFFF" : "#FFFFFF";
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="Wellbank"
      className={cn("h-9 w-9", className)}
    >
      <path
        d="M30.6 7.5c-8.4 4.6-14.2 13-15.6 22.9-.9 6.4.6 12.6 4 17.6 4.7-2.9 8.4-7.4 10.4-12.8 2.5-6.7 2.9-14.4 1.2-27.7Z"
        fill={accent}
      />
      <path
        d="M33.4 7.5c8.4 4.6 14.2 13 15.6 22.9.9 6.4-.6 12.6-4 17.6-4.7-2.9-8.4-7.4-10.4-12.8-2.5-6.7-2.9-14.4-1.2-27.7Z"
        fill={accent}
      />
      <path
        d="M21.5 23.5c2.1 9.4 6.4 15.6 10.5 18.4 4.1-2.8 8.4-9 10.5-18.4"
        fill="none"
        stroke={wave}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Full lock-up. `light` renders the wordmark for dark surfaces.
 */
export default function Logo({ className, size = "md", light = false, markOnly = false }) {
  const markSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const wordSize =
    size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markSize} />
      {!markOnly && (
        <span
          className={cn(
            "font-heading font-extrabold tracking-[-0.03em]",
            wordSize,
            light ? "text-white" : "text-secondary"
          )}
        >
          Wellbank
        </span>
      )}
    </span>
  );
}