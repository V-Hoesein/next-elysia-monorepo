"use client";

import { LogOut } from "lucide-react";
import { ButtonV2 } from "@/components/shared/button-v2";
import { SignOutConfirmation } from "./sign-out-confirmation";

export function SignOutButton() {
  return <SignOutConfirmation>{(requestLogout, isPending) => (
    <ButtonV2 type="button" variant="outline" disabled={isPending} onClick={requestLogout}>
      <LogOut aria-hidden="true" />Keluar
    </ButtonV2>
  )}</SignOutConfirmation>;
}
