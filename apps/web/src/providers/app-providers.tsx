"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import dynamic from "next/dynamic";
import { Toaster } from "@/components/ui/toast";
import { getQueryClient } from "@/lib/query/client";

const Devtools = process.env.NODE_ENV === "development"
  ? dynamic(() => import("./devtools"), { ssr: false })
  : () => null;

export function AppProviders({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}><MotionConfig reducedMotion="user"><Toaster>{children}</Toaster></MotionConfig><Devtools /></QueryClientProvider>;
}
