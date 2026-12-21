"use client";

import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { ButtonV2 } from "@/components/shared/button-v2";
import { toast } from "@/components/ui/toast";
import { signOut } from "./api";
import { errorMessage } from "./messages";
import { clearSession } from "./queries";

export function SignOutButton() {
  const client = useQueryClient();
  const router = useRouter();
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: signOut,
    retry: false,
    networkMode: "always",
    onSuccess: async () => {
      await clearSession(client);
      router.replace("/sign-in");
    },
    onError: (error) => {
      toast.add({ id: "logout-result", type: "error", title: "Gagal keluar", description: errorMessage(error), priority: "high" });
    },
    onSettled: () => { locked.current = false; },
  });

  return <ButtonV2 type="button" variant="outline" loading={mutation.isPending} onClick={() => {
    if (locked.current) return;
    locked.current = true;
    mutation.mutate();
  }}>{!mutation.isPending && <LogOut aria-hidden="true" />}{mutation.isPending ? "Sedang keluar…" : "Keluar"}</ButtonV2>;
}
