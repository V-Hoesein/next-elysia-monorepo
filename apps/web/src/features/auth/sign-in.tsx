"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, ArrowRight, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthError, currentUserQuery, loginError, safeReturnTo, signIn } from "./auth-api";

export function SignIn() {
  const router = useRouter();
  const destination = safeReturnTo(useSearchParams().get("returnTo"));
  const client = useQueryClient();
  const user = useQuery(currentUserQuery());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const locked = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user.isFetching && user.isSuccess && user.data && !confirming && !busy) router.replace(destination);
  }, [user.isFetching, user.isSuccess, user.data, confirming, busy, router, destination]);

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  async function confirmSession() {
    const result = await user.refetch();
    if (result.data && !result.isError) { setPassword(""); router.replace(destination); return; }
    setMessage(result.isError ? "Login diterima, tetapi sesi belum dapat diperiksa. Coba periksa sesi lagi." : "Sesi tidak ditemukan. Silakan masuk kembali.");
    if (!result.isError) setConfirming(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || retryAt > Date.now()) return;
    const next = { email: !email.trim() ? "Masukkan email." : !emailRef.current?.validity.valid ? "Masukkan email yang valid." : undefined, password: !password ? "Masukkan kata sandi." : undefined };
    setErrors(next); setMessage("");
    if (next.email || next.password) { (next.email ? emailRef : passwordRef).current?.focus(); return; }
    locked.current = true; setBusy(true);
    try {
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      await signIn(email.trim(), password);
      setPassword(""); setConfirming(true);
      await confirmSession();
    } catch (error) {
      if (error instanceof AuthError && error.code === "INVALID_EMAIL") {
        setErrors({ email: "Masukkan email yang valid." });
        emailRef.current?.focus();
        return;
      }
      if (error instanceof AuthError && error.status === 429 && error.retryAfter) {
        const seconds = Number(error.retryAfter);
        const until = Number.isFinite(seconds) ? Date.now() + Math.max(0, seconds) * 1000 : Date.parse(error.retryAfter);
        if (Number.isFinite(until) && until > Date.now()) setRetryAt(until);
      }
      setMessage(loginError(error));
    }
    finally { locked.current = false; setBusy(false); }
  }

  const checking = (user.isPending || (user.isFetching && !confirming && !busy)) && !user.isError;
  const sessionError = user.isError && !confirming && !busy;
  return <main className="flex min-h-screen flex-col bg-background text-foreground">
    <header className="flex h-20 items-center border-b px-6 sm:px-10"><div className="flex items-center gap-3 text-sm font-semibold tracking-tight"><span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Layers className="size-4" aria-hidden="true" /></span>ERP</div></header>
    <div className="flex flex-1 items-center justify-center px-5 py-14"><section className="w-full max-w-sm" aria-labelledby="sign-in-title">
      <p className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Akun Anda</p>
      <h1 id="sign-in-title" className="text-3xl font-semibold tracking-tight">Masuk</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">Masukkan email dan kata sandi untuk melanjutkan.</p>
      {checking || (user.data && !user.isError && !confirming) ? <p role="status" className="mt-8 text-sm text-muted-foreground">Memeriksa sesi…</p> : sessionError ? <div className="mt-8 space-y-4"><p role="alert" className="text-sm text-destructive">Sesi tidak dapat diperiksa. Periksa koneksi lalu coba lagi.</p><Button variant="outline" onClick={() => user.refetch()}>Coba lagi</Button></div> : confirming ? <div className="mt-8 space-y-4"><p role="alert" className="text-sm text-destructive">{message || "Memeriksa sesi…"}</p><Button type="button" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await confirmSession(); } finally { setBusy(false); } }}>Periksa sesi lagi</Button></div> : <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input ref={emailRef} id="email" name="email" type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); setMessage(""); }} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} className="h-11" />{errors.email && <p id="email-error" className="text-sm text-destructive">{errors.email}</p>}</div>
        <div className="space-y-2"><Label htmlFor="password">Kata sandi</Label><div className="relative"><Input ref={passwordRef} id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined })); setMessage(""); }} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} className="h-11 pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1" aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button></div>{errors.password && <p id="password-error" className="text-sm text-destructive">{errors.password}</p>}</div>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <Button type="submit" size="lg" className="h-11 w-full" disabled={busy || retryAt > 0}>{busy ? "Sedang masuk…" : <>Masuk <ArrowRight aria-hidden="true" /></>}</Button>
        <p className="text-center text-sm text-muted-foreground">Belum punya akun? <Link className="font-medium text-foreground underline underline-offset-4" href={`/sign-up?returnTo=${encodeURIComponent(destination)}`}>Daftar</Link></p>
      </form>}
    </section></div><footer className="px-6 py-6 text-center text-xs text-muted-foreground">ERP · Akses akun</footer>
  </main>;
}
