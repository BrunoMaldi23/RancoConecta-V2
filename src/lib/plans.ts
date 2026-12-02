import type { Database, Json } from "@/types/database";

export type SubscriptionPlan = Database["public"]["Tables"]["subscription_plans"]["Row"];
export type PaidPlanCode = "semiannual" | "annual";

export const planFallbacks: Record<PaidPlanCode, { name: string; priceClp: number; billingPeriodLabel: string; durationDays: number }> = {
  semiannual: { name: "Semestral", priceClp: 24_000, billingPeriodLabel: "6 meses", durationDays: 180 },
  annual: { name: "Anual", priceClp: 39_000, billingPeriodLabel: "1 año", durationDays: 365 },
};

export function planFeatures(value: Json | unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function formatPlanPrice(amount: number): string {
  return amount === 0 ? "Sin costo" : `$${amount.toLocaleString("es-CL")} CLP`;
}
