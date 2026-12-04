"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** URL fragments are not sent to Next.js, so the old review deep link redirects after hydration. */
export function LegacyReviewsRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (window.location.hash === "#resenas") router.replace("/admin/resenas");
  }, [router]);
  return null;
}
