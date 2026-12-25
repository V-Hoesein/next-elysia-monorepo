import { Suspense, type ReactNode } from "react";
import { ProtectedPage } from "@/features/auth/protected-page";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<p role="status" className="p-6">Memeriksa sesi…</p>}><ProtectedPage>{children}</ProtectedPage></Suspense>;
}
