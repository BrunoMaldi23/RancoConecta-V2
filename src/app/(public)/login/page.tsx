import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { robots: { index: false, follow: false } };

type LoginSearch = { [key: string]: string | string[] | undefined };
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
const safeNext = (value: string | undefined) => value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : "/";

async function LoginContent({ searchParams }: { searchParams: Promise<LoginSearch> }) {
  const search = await searchParams;
  return <LoginForm nextPath={safeNext(first(search.next))} registered={first(search.registered) === "1"} initialMode={first(search.tab) === "signup" ? "signup" : "signin"} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return <Suspense fallback={<main className="flex flex-1 items-center justify-center px-4 py-12"><div className="h-[520px] w-full max-w-[440px] animate-pulse rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]" /></main>}><LoginContent searchParams={props.searchParams} /></Suspense>;
}
