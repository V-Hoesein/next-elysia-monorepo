import { Suspense } from "react";
import { SignUp } from "@/features/auth/sign-up";

export default function SignUpPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center"><p role="status">Memeriksa sesi…</p></main>}><SignUp /></Suspense>;
}
