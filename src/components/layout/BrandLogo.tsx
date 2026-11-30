"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandLogo({ className, priority = false }: { className?: string; priority?: boolean }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  return (
    <Link href="/" aria-label="RancoConecta, inicio" className={cn("inline-flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]", className)}>
      <span className="relative block h-8 w-[148px] overflow-hidden md:h-9 md:w-[176px]">
        {!imageUnavailable ? <Image
          src="/brand/logo-rancoconecta.png"
          alt="RancoConecta"
          width={1024}
          height={768}
          sizes="(max-width: 768px) 148px, 176px"
          priority={priority}
          unoptimized
          onError={() => setImageUnavailable(true)}
          className="absolute left-0 top-1/2 h-auto w-full max-w-none -translate-y-1/2 object-contain"
        /> : <span className="flex h-full items-center gap-2.5" aria-hidden="true">
          <svg viewBox="0 0 64 56" className="h-8 w-9 shrink-0" fill="none">
            <path d="M11 22c5-10 13-15 21-15s16 5 21 15" stroke="#EA580C" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="11" cy="22" r="3.5" fill="#EA580C" /><circle cx="53" cy="22" r="3.5" fill="#EA580C" />
            <path d="M5 43 26 20l13 15 7-8 13 16H5Z" fill="#15803D" />
            <path d="m21 26 5-6 7 8-6-2-3 3-3-3Z" fill="white" />
            <path d="M7 45c9-4 17-4 26 0s17 4 25 0" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span className="whitespace-nowrap text-base font-bold tracking-tight text-[#0F172A]">Ranco<span className="text-[#EA580C]">Conecta</span></span>
        </span>}
      </span>
    </Link>
  );
}
