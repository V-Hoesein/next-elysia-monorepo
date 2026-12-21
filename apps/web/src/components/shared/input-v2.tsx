"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type InputV2Props = ComponentProps<typeof Input> & { icon?: ReactNode };

export function InputV2({ icon, type, className, disabled, id, ...props }: InputV2Props) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  return <div className="relative min-w-0">
    {icon && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground [&>svg]:size-4">{icon}</span>}
    <Input {...props} id={id} disabled={disabled} type={password && visible ? "text" : type} className={cn("h-11", icon && "pl-10", password && "pr-12", className)} />
    {password && <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-controls={id} aria-pressed={visible} aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} className="absolute inset-y-0 right-1 my-auto" onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</Button>}
  </div>;
}
