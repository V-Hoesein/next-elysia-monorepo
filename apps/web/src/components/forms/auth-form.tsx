import type { ComponentProps, ReactNode } from "react";
import { FieldGroup } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export function AuthForm({ className, children, submitting = false, ...props }: ComponentProps<"form"> & { submitting?: boolean }) {
  return <form className={cn("flex flex-col gap-6", className)} {...props} aria-busy={submitting || props["aria-busy"]}><fieldset disabled={submitting} className="min-w-0 border-0 p-0"><FieldGroup>{children}</FieldGroup></fieldset></form>;
}

export function AuthHeading({ title, description }: { title: string; description: string }) {
  return <div className="mb-8 flex flex-col items-center gap-2 text-center"><h1 className="text-2xl font-bold">{title}</h1><p className="text-sm text-balance text-muted-foreground">{description}</p></div>;
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="grid min-h-svh lg:grid-cols-2">
    <div className="flex flex-col gap-4 p-6 md:p-10">
      <div className="flex justify-center md:justify-start"><span className="flex items-center gap-2 font-medium"><span className="grid size-6 place-items-center rounded-md bg-primary text-xs text-primary-foreground" aria-hidden="true">E</span>ERP</span></div>
      <div className="flex flex-1 items-center justify-center py-8"><div className="w-full min-w-0 max-w-xs">{children}</div></div>
    </div>
    <div aria-hidden="true" className="relative hidden overflow-hidden bg-muted lg:grid lg:place-items-center"><div className="absolute size-[36rem] rounded-full border border-foreground/10" /><div className="absolute size-[26rem] rounded-full border border-foreground/10" /><div className="absolute size-64 rounded-full border border-foreground/10" /><span className="text-6xl font-semibold tracking-tighter text-foreground/15">ERP</span></div>
  </main>;
}
