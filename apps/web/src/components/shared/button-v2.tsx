import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export type ButtonV2Props = ComponentProps<typeof Button> & { loading?: boolean };

export function ButtonV2({ className, loading = false, disabled, children, ...props }: ButtonV2Props) {
  return <Button className={cn("min-h-10", className)} {...props} disabled={disabled || loading} aria-busy={loading || props["aria-busy"]}>{loading && <Loader2 data-slot="button-loading" className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}{children}</Button>;
}
