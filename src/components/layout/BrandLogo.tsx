import Link from "next/link";
import { Waves } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="RancoConecta, inicio" className={cn("inline-flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]", className)}>
      <span className="flex size-9 items-center justify-center rounded-lg bg-[#15803D] text-white"><Waves aria-hidden="true" size={20} strokeWidth={2} /></span>
      <span className="font-semibold tracking-tight text-[#0F172A]">RancoConecta</span>
    </Link>
  );
}
