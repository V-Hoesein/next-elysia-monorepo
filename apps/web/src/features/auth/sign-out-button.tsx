"use client";

import { LogOut } from "lucide-react";
import { ButtonV2 } from "@/components/shared/button-v2";
import { useSignOut } from "./use-sign-out";

export function SignOutButton() {
  const { logout, isPending } = useSignOut();
  return <ButtonV2 type="button" variant="outline" loading={isPending} onClick={logout}>{!isPending && <LogOut aria-hidden="true" />}{isPending ? "Sedang keluar…" : "Keluar"}</ButtonV2>;
}
