"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type GalleryImage = { url: string; caption: string | null };

export function PhotoGallery({ images, businessName }: { images: GalleryImage[]; businessName: string }) {
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    if (active === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActive(null);
      if (event.key === "ArrowRight") setActive((current) => current === null ? null : (current + 1) % images.length);
      if (event.key === "ArrowLeft") setActive((current) => current === null ? null : (current - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", closeOnEscape); };
  }, [active, images.length]);
  if (!images.length) return <div className="flex aspect-[2.2] items-center justify-center rounded-xl bg-[#F1F5F9] text-sm text-[#475569]">Este proveedor aún no ha subido fotos.</div>;
  return <>
    <div className="grid grid-cols-2 gap-2 overflow-hidden rounded-xl md:grid-cols-4 md:gap-3">
      {images.slice(0, 4).map((image, index) => {
        const onlyImage = images.length === 1;
        const layout = index === 0
          ? onlyImage
            ? "col-span-2 aspect-[1.55] md:col-span-4 md:aspect-[2.2]"
            : "col-span-2 row-span-2 aspect-[1.55] md:aspect-auto"
          : "aspect-[1.5]";
        return <button key={image.url} type="button" onClick={() => setActive(index)} aria-label={`Ver foto ${index + 1} de ${images.length}`} className={`group relative overflow-hidden bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#15803D] ${layout}`}>
        <Image src={image.url} alt={image.caption || `${businessName}, foto ${index + 1}`} fill sizes="(max-width: 768px) 50vw, 30vw" loading={index === 0 ? "eager" : "lazy"} unoptimized className="object-cover transition-transform duration-300 group-hover:scale-[1.025]" />
        {index === 3 && images.length > 4 && <span className="absolute inset-0 flex items-center justify-center bg-slate-950/50 text-lg font-semibold text-white">+{images.length - 4} fotos</span>}
      </button>;
      })}
    </div>
    {active !== null && <div role="dialog" aria-modal="true" aria-label={`Galería de ${businessName}`} className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/95 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setActive(null); }}><button type="button" onClick={() => setActive(null)} aria-label="Cerrar galería" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"><X size={23} /></button><button type="button" aria-label="Foto anterior" onClick={() => setActive((active - 1 + images.length) % images.length)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 md:left-8"><ChevronLeft size={24} /></button><figure className="flex h-[78dvh] w-full max-w-5xl flex-col items-center justify-center gap-3"><div className="relative min-h-0 w-full flex-1"><Image src={images[active].url} alt={images[active].caption || `${businessName}, foto ${active + 1}`} fill sizes="95vw" unoptimized className="object-contain" /></div><figcaption className="text-sm text-white/80">{images[active].caption || businessName} · {active + 1} / {images.length}</figcaption></figure><button type="button" aria-label="Foto siguiente" onClick={() => setActive((active + 1) % images.length)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 md:right-8"><ChevronRight size={24} /></button></div>}
  </>;
}
