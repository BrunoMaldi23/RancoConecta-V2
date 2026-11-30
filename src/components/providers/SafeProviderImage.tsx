"use client";

import { useState } from "react";
import Image from "next/image";
import { BriefcaseBusiness, Compass, Cpu, Droplets, Hammer, Tractor, Truck, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const categoryIcons: Record<string, LucideIcon> = { Hammer, Zap, Droplets, Compass, Tractor, Cpu, Truck, Briefcase: BriefcaseBusiness };

export function SafeProviderImage({ src, alt, categoryIcon, eager = false, fit = "cover" }: {
  src?: string;
  alt: string;
  categoryIcon?: string;
  eager?: boolean;
  fit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState(false);
  const Icon = categoryIcons[categoryIcon ?? ""] ?? BriefcaseBusiness;

  return <>
    {src && !failed ? <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
      loading={eager ? "eager" : "lazy"}
      unoptimized
      onError={() => setFailed(true)}
      className={fit === "cover" ? "object-cover" : "object-contain"}
    /> : <div aria-label={`Imagen no disponible: ${alt}`} role="img" className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-[#15803D]">
      <Icon aria-hidden="true" size={38} strokeWidth={1.35} />
    </div>}
  </>;
}
