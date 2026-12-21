"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Mail, LockKeyhole, UserRound, ArrowRight } from "lucide-react";
import { ButtonV2 as Button } from "@/components/shared/button-v2";
import { FormInput } from "@/components/forms/form-input";
import { AuthForm, AuthHeading, AuthLayout } from "@/components/forms/auth-form";
import { signUpSchema } from "./schemas";
import { AuthError, signUp } from "./api";
import { useAuthCooldown, useGuestSession, useServerErrorFocus } from "../../hooks/use-auth-page";

export function SignUp() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (values: { name: string; email: string; password: string }) => signUp(values.name, values.email, values.password),
    retry: false,
    gcTime: 0,
    networkMode: "always",
  });
  const { register, handleSubmit, setError, clearErrors, resetField, setFocus, formState: { errors } } = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", confirmation: "" },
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
    if (result.data && !result.isError) { router.replace(destination); return; }
    setMessage(result.isError ? "Pendaftaran diterima, tetapi sesi belum dapat diperiksa. Coba periksa sesi lagi." : "Akun dibuat, tetapi sesi tidak ditemukan. Silakan masuk dengan akun Anda.");
  }

  async function submit({ name, email, password }: { name: string; email: string; password: string }) {
    if (locked.current || retryAt > Date.now()) return;
    setMessage("");
    locked.current = true; setBusy(true);
    try {
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      try { await mutation.mutateAsync({ name, email, password }); }
      finally { mutation.reset(); }
      resetField("password"); resetField("confirmation"); setConfirming(true);
      await confirmSession();
    } catch (error) {
      if (error instanceof AuthError) {
        if (error.code === "INVALID_EMAIL") { setError("email", { type: "server", message: "Masukkan email yang valid." }); return; }
        if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") { setError("password", { type: "server", message: "Kata sandi harus 8–128 karakter." }); return; }
        if (error.status === 429 && error.retryAfter) {
          startCooldown(error.retryAfter);
        }
        setMessage(error.status === 429 ? "Terlalu banyak percobaan. Tunggu sebelum mencoba lagi." : error.status === 403 ? "Permintaan ditolak. Periksa alamat aplikasi atau hubungi administrator." : error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ? "Pendaftaran tidak berhasil. Coba masuk atau gunakan email lain." : "Pendaftaran tidak berhasil. Periksa data atau coba lagi.");
      } else {
        setMessage("Koneksi terputus. Akun mungkin sudah dibuat; coba masuk sebelum mendaftar lagi.");
      }
    } finally { locked.current = false; setBusy(false); }
  }

  const checking = (user.isPending || (user.isFetching && !confirming && !busy)) && !user.isError;
  const sessionError = user.isError && !confirming && !busy;
  const signInHref = `/sign-in?returnTo=${encodeURIComponent(destination)}`;
  return <AuthLayout>
    <AuthHeading title="Buat akun" description="Masukkan nama, email, dan kata sandi untuk mendaftar." />
    {checking || (user.data && !user.isError && !confirming) ? <p role="status" className="text-sm text-muted-foreground">Memeriksa sesi…</p> : sessionError ? <div className="space-y-4"><p role="alert" className="text-sm text-destructive">Sesi tidak dapat diperiksa. Periksa koneksi lalu coba lagi.</p><Button variant="outline" onClick={() => user.refetch()}>Coba lagi</Button></div> : confirming ? <div className="space-y-4"><p role="status" className="text-sm">{message || "Memeriksa sesi…"}</p><Button type="button" variant="outline" loading={busy} onClick={async () => { setBusy(true); try { await confirmSession(); } finally { setBusy(false); } }}>Periksa sesi lagi</Button><p><Link className="text-sm underline underline-offset-4" href={signInHref}>Ke halaman masuk</Link></p></div> : <AuthForm submitting={busy} onSubmit={(event) => void handleSubmit(submit)(event)} noValidate>
      <FormInput id="name" label="Nama" type="text" autoComplete="name" icon={<UserRound />} {...register("name", { onChange: () => { clearErrors("name"); setMessage(""); } })} error={errors.name?.message} />
      <FormInput id="email" label="Email" type="email" autoComplete="email" icon={<Mail />} {...register("email", { onChange: () => { clearErrors("email"); setMessage(""); } })} error={errors.email?.message} />
      <FormInput id="password" label="Kata sandi" type="password" autoComplete="new-password" icon={<LockKeyhole />} {...register("password", { onChange: () => { clearErrors("password"); setMessage(""); } })} error={errors.password?.message} hint="8–128 karakter." />
      <FormInput id="confirmation" label="Konfirmasi kata sandi" type="password" autoComplete="new-password" icon={<LockKeyhole />} {...register("confirmation", { onChange: () => { clearErrors("confirmation"); setMessage(""); } })} error={errors.confirmation?.message} />
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Button type="submit" size="lg" className="h-11 w-full" loading={busy} disabled={retryAt > 0}>{busy ? "Mendaftarkan…" : <>Buat akun <ArrowRight aria-hidden="true" /></>}</Button>
      <p className="text-center text-sm text-muted-foreground">Sudah punya akun? <Link className="font-medium text-foreground underline underline-offset-4" href={signInHref}>Masuk</Link></p>
    </AuthForm>}
  </AuthLayout>;
}
