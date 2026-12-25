"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import type { FieldError } from "react-hook-form";
import { currentUserQuery } from "../features/auth/queries";
import { safeCallbackURL } from "../features/auth/redirect";

export function useGuestSession(blockRedirect: boolean) {
  const router = useRouter();
  const destination = safeCallbackURL(useSearchParams().get("callbackURL"));
  const user = useQuery(currentUserQuery());
  const authenticated = !user.isFetching && user.isSuccess && !!user.data;

  useEffect(() => {
    if (authenticated && !blockRedirect) router.replace(destination);
  }, [authenticated, blockRedirect, router, destination]);

  return { user, router, destination };
}

export function useServerErrorFocus(
  busy: boolean,
  errors: { email?: FieldError; password?: FieldError },
  setFocus: (field: "email" | "password") => void,
) {
  const field = errors.email?.type === "server" ? "email" : errors.password?.type === "server" ? "password" : undefined;
  useEffect(() => {
    if (!busy && field) setFocus(field);
  }, [busy, field, setFocus]);
}

export function useAuthCooldown() {
  const [retryAt, setRetryAt] = useState(0);

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  function startCooldown(retryAfter: string) {
    const seconds = Number(retryAfter);
    const until = Number.isFinite(seconds) ? Date.now() + Math.max(0, seconds) * 1000 : Date.parse(retryAfter);
    if (Number.isFinite(until) && until > Date.now()) setRetryAt(until);
  }

  return { retryAt, startCooldown };
}
