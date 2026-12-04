"use client";

import { useEffect, useRef, useState, type DragEvent, type ChangeEvent } from "react";
import Image from "next/image";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/workspace/SubmitButton";
import { removeProviderAvatarAction, uploadProviderAvatarAction } from "@/app/actions/sprint3";

const maxSize = 5 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

export function ProviderAvatarUploader({ avatarUrl, businessName }: { avatarUrl: string | null; businessName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [selected, setSelected] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function accept(file?: File) {
    if (!file) return;
    if (!allowedTypes.includes(file.type)) { setError("Elige una imagen JPG, PNG o WebP."); if (inputRef.current) inputRef.current.value = ""; return; }
    if (file.size > maxSize) { setError("La imagen debe pesar hasta 5 MB."); if (inputRef.current) inputRef.current.value = ""; return; }
    setError("");
    setSelected(true);
    setImageFailed(false);
    setPreview(URL.createObjectURL(file));
    const transfer = new DataTransfer();
    transfer.items.add(file);
    if (inputRef.current) inputRef.current.files = transfer.files;
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) { accept(event.currentTarget.files?.[0]); }
  function onDrop(event: DragEvent<HTMLLabelElement>) { event.preventDefault(); setDragging(false); accept(event.dataTransfer.files[0]); }

  const image = preview ?? (imageFailed ? null : avatarUrl);
  return <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
    <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-100 bg-emerald-50 text-xl font-semibold text-emerald-800">
      {image ? <Image key={image} src={image} alt={`Foto de ${businessName}`} fill unoptimized sizes="80px" onError={() => setImageFailed(true)} className="object-cover" /> : businessName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("es-CL")).join("") || "RC"}
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-sm leading-6 text-slate-600">Foto de perfil del negocio · JPG, PNG o WebP · hasta 5 MB.</p>
      <form action={uploadProviderAvatarAction} className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
        <input ref={inputRef} type="file" name="avatar" id="provider-avatar" accept="image/jpeg,image/png,image/webp" required className="sr-only" onChange={onChange} />
        <label htmlFor="provider-avatar" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop} className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm transition-colors ${dragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 bg-white hover:border-emerald-400 hover:bg-emerald-50/50"}`}>
          <ImagePlus size={17} className="shrink-0 text-emerald-700" /><span className="min-w-0 truncate">{selected ? "Imagen lista para guardar" : "Arrastra una imagen o selecciónala"}</span>
        </label>
        <SubmitButton disabled={!selected} pendingLabel="Subiendo foto…" className="min-h-11 whitespace-nowrap"><span className="inline-flex items-center gap-2"><Camera size={16} />{avatarUrl ? "Guardar foto" : "Subir foto"}</span></SubmitButton>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
      {avatarUrl && <form action={removeProviderAvatarAction} className="mt-2"><SubmitButton tone="secondary" pendingLabel="Quitando foto…" className="min-h-9 border-0 px-0 py-1 text-sm text-rose-700 hover:bg-transparent"><span className="inline-flex items-center gap-1.5"><Trash2 size={15} />Quitar foto</span></SubmitButton></form>}
    </div>
  </div>;
}
