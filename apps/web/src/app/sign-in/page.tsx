import { Suspense } from "react";
import { SignIn } from "@/features/auth/sign-in";

export default function SignInPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center"><p role="status">Memeriksa sesi…</p></main>}><SignIn /></Suspense>;
}
