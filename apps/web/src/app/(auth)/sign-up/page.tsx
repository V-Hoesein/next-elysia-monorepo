import { Suspense } from "react";
import { SignUp } from "@/features/auth/sign-up";

export default function Page() {
  return <Suspense fallback={<p role="status">Memeriksa sesi…</p>}><SignUp /></Suspense>;
}
