"use client";

import type { ReactNode, ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";

const primary = "inline-flex items-center justify-center rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60";
const secondary = "inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children?: ReactNode;
  tone?: "primary" | "secondary";
  pendingLabel?: string;
  confirmMessage?: string;
};

export function SubmitButton({ children = "Guardar cambios", tone = "primary", pendingLabel = "Guardando…", confirmMessage, onClick, className = "", disabled, ...props }: Props) {
  const { pending, data } = useFormStatus();
  const activeSubmit = !props.name || data?.get(props.name) === props.value;
  const isPending = pending && activeSubmit;

  return <button
    {...props}
    type={props.type ?? "submit"}
    onClick={(event) => {
      if (confirmMessage && !window.confirm(confirmMessage)) {
        event.preventDefault();
        return;
      }
      onClick?.(event);
    }}
    disabled={disabled || pending}
    aria-busy={isPending}
    className={`${tone === "primary" ? primary : secondary} ${className}`.trim()}
  >{isPending ? pendingLabel : children}</button>;
}
