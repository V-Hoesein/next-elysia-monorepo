"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Mail, LockKeyhole, ArrowRight } from "lucide-react";
import { ButtonV2 as Button } from "@/components/shared/button-v2";
import { FormInput } from "@/components/forms/form-input";
import { AuthForm, AuthHeading, AuthLayout } from "@/components/forms/auth-form";
import { signInSchema } from "./schemas";
import { AuthError, signIn } from "./api";
import { useAuthCooldown, useGuestSession, useServerErrorFocus } from "../../hooks/use-auth-page";
import { toast } from "@/components/ui/toast";
import { loginError } from "./messages";

export function SignIn() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (values: { email: string; password: string }) => signIn(values.email, values.password),
    retry: false,
    gcTime: 0,
    networkMode: "always",
  });
  const { register, handleSubmit, setError, clearErrors, resetField, setFocus, formState: { errors } } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { retryAt, startCooldown } = useAuthCooldown();
  const { user, router, destination } = useGuestSession(busy || confirming);
  useServerErrorFocus(busy, errors, setFocus);
  const locked = useRef(false);

  async function confirmSession() {
    const result = await user.refetch();
    if (result.data && !result.isError) {
      toast.add({ id: "login-result", type: "success", title: "Berhasil masuk", description: "Selamat datang kembali." });
      router.replace(destination);
      return;
    }
    setMessage(result.isError ? "Login diterima, tetapi sesi belum dapat diperiksa. Coba periksa sesi lagi." : "Sesi tidak ditemukan. Silakan masuk kembali.");
    if (!result.isError) setConfirming(false);
  }

  async function submit({ email, password }: { email: string; password: string }) {
    if (locked.current || retryAt > Date.now()) return;
    setMessage("");
    locked.current = true; setBusy(true);
    try {
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      try { await mutation.mutateAsync({ email, password }); }
      finally { mutation.reset(); }
      resetField("password"); setConfirming(true);
      await confirmSession();
    } catch (error) {
      if (error instanceof AuthError && error.code === "INVALID_EMAIL") {
        setError("email", { type: "server", message: "Masukkan email yang valid." });
        return;
      }
      if (error instanceof AuthError && error.status === 429 && error.retryAfter) {
        startCooldown(error.retryAfter);
      }
      toast.add({ id: "login-result", type: "error", title: "Gagal masuk", description: loginError(error), priority: "high" });
    }
    finally { locked.current = false; setBusy(false); }
  }

  const checking = (user.isPending || (user.isFetching && !confirming && !busy)) && !user.isError;
  const sessionError = user.isError && !confirming && !busy;
  return <AuthLayout>
    <AuthHeading title="Masuk" description="Masukkan email dan kata sandi untuk melanjutkan." />
    {checking || (user.data && !user.isError && !confirming) ? <p role="status" className="text-sm text-muted-foreground">Memeriksa sesi…</p> : sessionError ? <div className="space-y-4"><p role="alert" className="text-sm text-destructive">Sesi tidak dapat diperiksa. Periksa koneksi lalu coba lagi.</p><Button variant="outline" onClick={() => user.refetch()}>Coba lagi</Button></div> : confirming ? <div className="space-y-4"><p role="status" className="text-sm">{message || "Memeriksa sesi…"}</p><Button type="button" variant="outline" loading={busy} onClick={async () => { setBusy(true); try { await confirmSession(); } finally { setBusy(false); } }}>Periksa sesi lagi</Button></div> : <AuthForm submitting={busy} onSubmit={(event) => void handleSubmit(submit)(event)} noValidate>
      <FormInput id="email" label="Email" type="email" autoComplete="username" icon={<Mail />} {...register("email", { onChange: () => { clearErrors("email"); setMessage(""); } })} error={errors.email?.message} />
      <FormInput id="password" label="Kata sandi" type="password" autoComplete="current-password" icon={<LockKeyhole />} {...register("password", { onChange: () => { clearErrors("password"); setMessage(""); } })} error={errors.password?.message} />
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Button type="submit" size="lg" className="h-11 w-full" loading={busy} disabled={retryAt > 0}>{busy ? "Sedang masuk…" : <>Masuk <ArrowRight aria-hidden="true" /></>}</Button>
      <p className="text-center text-sm text-muted-foreground">Belum punya akun? <Link className="font-medium text-foreground underline underline-offset-4" href={`/sign-up?returnTo=${encodeURIComponent(destination)}`}>Daftar</Link></p>
    </AuthForm>}
  </AuthLayout>;
}
