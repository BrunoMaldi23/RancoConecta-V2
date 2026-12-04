export function verificationLabel(status: string) {
  const labels: Record<string, string> = {
    pending: "Pendiente",
    approved: "Verificado",
    rejected: "Rechazado",
    suspended: "Suspendido",
  };
  return labels[status] ?? status;
}

export function roleLabel(role: string) {
  const labels: Record<string, string> = { admin: "Administración", provider: "Proveedor", user: "Usuario" };
  return labels[role] ?? role;
}

export function isQaProvider(provider: { business_name?: string | null; admin_notes?: string | null }) {
  return `${provider.business_name ?? ""} ${provider.admin_notes ?? ""}`.toLocaleUpperCase("es-CL").includes("[QA-SEED]");
}

export function isQaEmail(email: string) {
  return /^qa-seed-[a-z0-9-]+-[1-5]@example\.invalid$/i.test(email);
}

export function planLabel(code: string, plans: { code: string; name: string }[]) {
  if (code === "free") return "Base";
  return plans.find((plan) => plan.code === code)?.name ?? code;
}
