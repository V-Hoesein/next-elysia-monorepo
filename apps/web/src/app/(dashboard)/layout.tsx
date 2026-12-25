import type { ReactNode } from "react";
import { ProtectedPage } from "@/features/auth/protected-page";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ProtectedPage>{children}</ProtectedPage>;
}
