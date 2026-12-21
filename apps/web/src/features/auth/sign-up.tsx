"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthError, currentUserQuery, safeReturnTo, signUp } from "./auth-api";

type Errors = { name?: string; email?: string; password?: string; confirmation?: string };

export function SignUp() {
  const router = useRouter();
  const destination = safeReturnTo(useSearchParams().get("returnTo"));
  const client = useQueryClient();
  const user = useQuery(currentUserQuery());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const locked = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmationRef = useRef<HTMLInputElement>(null);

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
    if (result.data && !result.isError) { router.replace(destination); return; }
    setMessage(result.isError ? "Pendaftaran diterima, tetapi sesi belum dapat diperiksa. Coba periksa sesi lagi." : "Akun dibuat, tetapi sesi tidak ditemukan. Silakan masuk dengan akun Anda.");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || retryAt > Date.now()) return;
    const next: Errors = {
      name: !name.trim() ? "Masukkan nama." : undefined,
      email: !email.trim() ? "Masukkan email." : !emailRef.current?.validity.valid ? "Masukkan email yang valid." : undefined,
      password: password.length < 8 || password.length > 128 ? "Kata sandi harus 8–128 karakter." : undefined,
      confirmation: confirmation !== password ? "Kata sandi belum cocok." : undefined,
    };
    setErrors(next); setMessage("");
    if (next.name || next.email || next.password || next.confirmation) {
      (next.name ? nameRef : next.email ? emailRef : next.password ? passwordRef : confirmationRef).current?.focus();
      return;
    }
    locked.current = true; setBusy(true);
    try {
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      await signUp(name.trim(), email.trim(), password);
      setPassword(""); setConfirmation(""); setConfirming(true);
      await confirmSession();
    } catch (error) {
      if (error instanceof AuthError) {
        if (error.code === "INVALID_EMAIL") { setErrors({ email: "Masukkan email yang valid." }); emailRef.current?.focus(); return; }
        if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") { setErrors({ password: "Kata sandi harus 8–128 karakter." }); passwordRef.current?.focus(); return; }
        if (error.status === 429 && error.retryAfter) {
          const seconds = Number(error.retryAfter);
          const until = Number.isFinite(seconds) ? Date.now() + Math.max(0, seconds) * 1000 : Date.parse(error.retryAfter);
          if (Number.isFinite(until) && until > Date.now()) setRetryAt(until);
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
  return <main className="flex min-h-screen flex-col bg-background text-foreground">
    <header className="flex h-20 items-center border-b px-6 sm:px-10"><div className="flex items-center gap-3 text-sm font-semibold tracking-tight"><span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Layers className="size-4" aria-hidden="true" /></span>ERP</div></header>
    <div className="flex flex-1 items-center justify-center px-5 py-14"><section className="w-full max-w-sm" aria-labelledby="sign-up-title">
      <p className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Akun Anda</p>
      <h1 id="sign-up-title" className="text-3xl font-semibold tracking-tight">Buat akun</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">Masukkan nama, email, dan kata sandi untuk mendaftar.</p>
      {checking || (user.data && !user.isError && !confirming) ? <p role="status" className="mt-8 text-sm text-muted-foreground">Memeriksa sesi…</p> : sessionError ? <div className="mt-8 space-y-4"><p role="alert" className="text-sm text-destructive">Sesi tidak dapat diperiksa. Periksa koneksi lalu coba lagi.</p><Button variant="outline" onClick={() => user.refetch()}>Coba lagi</Button></div> : confirming ? <div className="mt-8 space-y-4"><p role="status" className="text-sm">{message || "Memeriksa sesi…"}</p><Button type="button" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await confirmSession(); } finally { setBusy(false); } }}>Periksa sesi lagi</Button><p><Link className="text-sm underline underline-offset-4" href={signInHref}>Ke halaman masuk</Link></p></div> : <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
      <div className="space-y-2"><Label htmlFor="name">Nama</Label><Input ref={nameRef} id="name" name="name" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setErrors((x) => ({ ...x, name: undefined })); setMessage(""); }} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} className="h-11" />{errors.name && <p id="name-error" className="text-sm text-destructive">{errors.name}</p>}</div>
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input ref={emailRef} id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); setMessage(""); }} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} className="h-11" />{errors.email && <p id="email-error" className="text-sm text-destructive">{errors.email}</p>}</div>
      <div className="space-y-2"><Label htmlFor="password">Kata sandi</Label><div className="relative"><Input ref={passwordRef} id="password" name="password" type={visible ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined })); setMessage(""); }} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : "password-hint"} className="h-11 pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1" aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button></div>{errors.password ? <p id="password-error" className="text-sm text-destructive">{errors.password}</p> : <p id="password-hint" className="text-xs text-muted-foreground">8–128 karakter.</p>}</div>
      <div className="space-y-2"><Label htmlFor="confirmation">Konfirmasi kata sandi</Label><Input ref={confirmationRef} id="confirmation" name="confirmation" type={visible ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={(e) => { setConfirmation(e.target.value); setErrors((x) => ({ ...x, confirmation: undefined })); setMessage(""); }} aria-invalid={!!errors.confirmation} aria-describedby={errors.confirmation ? "confirmation-error" : undefined} className="h-11" />{errors.confirmation && <p id="confirmation-error" className="text-sm text-destructive">{errors.confirmation}</p>}</div>
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Button type="submit" size="lg" className="h-11 w-full" disabled={busy || retryAt > 0}>{busy ? "Mendaftarkan…" : <>Buat akun <ArrowRight aria-hidden="true" /></>}</Button>
      <p className="text-center text-sm text-muted-foreground">Sudah punya akun? <Link className="font-medium text-foreground underline underline-offset-4" href={signInHref}>Masuk</Link></p>
      </form>}
    </section></div><footer className="px-6 py-6 text-center text-xs text-muted-foreground">ERP · Akses akun</footer>
  </main>;
}
