"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ButtonV2 } from "@/components/shared/button-v2";
import { useSignOut } from "./use-sign-out";

export function SignOutConfirmation({ children }: {
  children: (requestLogout: () => void, isPending: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { logout, isPending } = useSignOut(() => setOpen(false));

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => { if (!isPending) setOpen(nextOpen); }}>
      {children(() => setOpen(true), isPending)}
      <AlertDialogContent initialFocus={cancelRef}>
        <AlertDialogHeader>
          <AlertDialogTitle>Keluar dari akun?</AlertDialogTitle>
          <AlertDialogDescription>
            Anda perlu masuk kembali untuk mengakses dashboard.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={isPending}>Batal</AlertDialogCancel>
          <ButtonV2 type="button" loading={isPending} onClick={logout}>
            {isPending ? "Sedang keluar…" : "Ya, keluar"}
          </ButtonV2>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
