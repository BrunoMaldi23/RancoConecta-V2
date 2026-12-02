import { Suspense } from "react";
import { RecoveryForm } from "@/components/auth/RecoveryForm";

export const metadata = { robots: { index: false, follow: false } };

type RecoverySearch = { [key: string]: string | string[] | undefined };
async function RecoveryContent({ searchParams }: { searchParams: Promise<RecoverySearch> }) {
  const params = await searchParams;
  return <RecoveryForm updateMode={(Array.isArray(params.mode) ? params.mode[0] : params.mode) === "update"} />;
}

export default function RecoverPage(props: PageProps<"/recuperar">) {
  return <Suspense fallback={<main className="flex flex-1 items-center justify-center px-4 py-12"><div className="h-[450px] w-full max-w-[940px] animate-pulse rounded-xl bg-[#F8FAFC]" /></main>}><RecoveryContent searchParams={props.searchParams} /></Suspense>;
}
