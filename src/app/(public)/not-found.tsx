import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

export const metadata: Metadata = {
  title: "Ficha no disponible | RancoConecta",
  robots: { index: false, follow: false },
};

export default function PublicNotFound() {
  return <NotFoundContent />;
}
