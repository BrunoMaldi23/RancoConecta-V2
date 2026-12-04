"use client";

import { useState } from "react";
import Image from "next/image";
import { BriefcaseBusiness } from "lucide-react";

export function PortfolioPhotoImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? <Image src={src} alt={alt} fill unoptimized sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw" onError={() => setFailed(true)} className="object-cover" /> : <div role="img" aria-label={`${alt}, imagen no disponible`} className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-emerald-800"><BriefcaseBusiness size={32} strokeWidth={1.5} aria-hidden="true" /></div>;
}
