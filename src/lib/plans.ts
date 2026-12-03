import type { Database, Json } from "@/types/database";

export type SubscriptionPlan = Database["public"]["Tables"]["subscription_plans"]["Row"];
export const paidPlanCodes = ["semiannual", "annual", "semestral", "oficio_semestral", "oficio_anual", "empresa_semestral", "empresa_anual"] as const;
export type PaidPlanCode = (typeof paidPlanCodes)[number];

export const planFallbacks: Record<PaidPlanCode, { name: string; priceClp: number; billingPeriodLabel: string; durationDays: number }> = {
  semiannual: { name: "Semestral", priceClp: 24_000, billingPeriodLabel: "6 meses", durationDays: 180 },
  annual: { name: "Anual", priceClp: 39_000, billingPeriodLabel: "1 año", durationDays: 365 },
  semestral: { name: "Semestral", priceClp: 24_000, billingPeriodLabel: "6 meses", durationDays: 180 },
  oficio_semestral: { name: "Oficio Semestral", priceClp: 24_000, billingPeriodLabel: "6 meses", durationDays: 180 },
  oficio_anual: { name: "Oficio Anual", priceClp: 39_000, billingPeriodLabel: "1 año", durationDays: 365 },
  empresa_semestral: { name: "Empresa Semestral", priceClp: 69_000, billingPeriodLabel: "6 meses", durationDays: 180 },
  empresa_anual: { name: "Empresa Anual", priceClp: 119_000, billingPeriodLabel: "1 año", durationDays: 365 },
};

export function planFeatures(value: Json | unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function formatPlanPrice(amount: number): string {
  return amount === 0 ? "Sin costo" : `$${amount.toLocaleString("es-CL")} CLP`;
}
