import React from "react";
import { cn } from "@/lib/utils";

export default function QrCode({ value, size = 220, className, alt = "Wellbank verification code" }) {
  if (!value) return null;
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=6&color=0F172A&bgcolor=FFFFFF&data=${encodeURIComponent(
    value
  )}`;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={cn("rounded-xl bg-white", className)}
    />
  );
}