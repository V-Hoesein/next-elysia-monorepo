"use client";

import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ButtonV2 } from "@/components/shared/button-v2";
import { currentUserQuery } from "./queries";
import { errorMessage } from "./messages";

// API endpoints must enforce authorization; this guard controls client navigation.
export function ProtectedPage({ children }: { children: ReactNode }) {
  const user = useQuery(currentUserQuery());
  const router = useRouter();
  const unauthenticated = user.isSuccess && !user.data;

  useEffect(() => {
    if (unauthenticated) {
      const destination = window.location.pathname + window.location.search;
      router.replace(`/sign-in?callbackURL=${encodeURIComponent(destination)}`);
    }
  }, [unauthenticated, router]);

  if (user.isError) return <div className="space-y-4 p-6"><p role="alert">{errorMessage(user.error)}</p><ButtonV2 loading={user.isFetching} onClick={() => void user.refetch()}>Coba lagi</ButtonV2></div>;
  if (user.isPending || !user.data) return <p role="status" className="p-6">Memeriksa sesi…</p>;
  return children;
}
