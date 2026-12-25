"use client";

import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { signOut } from "./api";
import { errorMessage } from "./messages";
import { clearSession } from "./queries";

export function useSignOut(onSignedOut: () => void) {
  const client = useQueryClient();
  const router = useRouter();
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: signOut,
    retry: false,
    networkMode: "always",
    onSuccess: async () => {
      onSignedOut();
      await clearSession(client);
      router.replace("/sign-in");
    },
    onError: (error) => {
      toast.add({ id: "logout-result", type: "error", title: "Gagal keluar", description: errorMessage(error), priority: "high" });
    },
    onSettled: () => { locked.current = false; },
  });

  function logout() {
    if (locked.current) return;
    locked.current = true;
    mutation.mutate();
  }

  return { logout, isPending: mutation.isPending };
}
