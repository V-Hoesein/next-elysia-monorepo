"use client";

import { useId, type ReactNode } from "react";
import { Field, FieldLabel, FieldDescription, FieldError } from "@/components/ui/field";
import { InputV2, type InputV2Props } from "@/components/shared/input-v2";

export type FormInputProps = InputV2Props & { label: ReactNode; error?: string; hint?: string };

export function FormInput({ label, error, hint, id, "aria-describedby": describedBy, ...props }: FormInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return <Field data-invalid={!!error}>
    <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
    <InputV2 {...props} id={inputId} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={[describedBy, descriptionId].filter(Boolean).join(" ") || undefined} />
    {error ? <FieldError id={descriptionId}>{error}</FieldError> : hint ? <FieldDescription id={descriptionId}>{hint}</FieldDescription> : null}
  </Field>;
}
