"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the inbox data every few seconds so new messages show up. */
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
