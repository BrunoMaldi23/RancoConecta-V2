import { RecoveryForm } from "@/components/auth/RecoveryForm";

export const metadata = { robots: { index: false, follow: false } };

export default function UpdatePasswordPage() {
  return <RecoveryForm updateMode />;
}
