---
name: consistent-form-submission
description: Apply consistent disabled controls and loading feedback when implementing or updating asynchronous forms, preserving values, validation focus, and the existing submission flow.
---

# Consistent form submission

Use this for form submission UX. Keep the repository's form library, transport, mutation/cache behavior and design system. Do not migrate unrelated forms unless asked.

## Submission contract

- Identify the full async workflow before selecting pending state: validation, submit, and any required confirmation before navigation. A mutation may finish before the form's work does. Await that workflow; unlock in `finally` on failure. Do not add a second flag if an existing lifecycle state already covers it.
- Disable every editable field and action button in the submitting form, including select/checkbox controls and password visibility buttons. Preserve controls that were independently disabled when submission ends. Only the initiating submit action displays loading; other actions are simply unavailable.
- Reuse the shared button's loading prop for a spinner, native disabled behavior and `aria-busy`. Keep a readable accessible label while pending; hide the decorative spinner from assistive technology and respect reduced motion.
- Prefer disabling a surrounding native `fieldset` when it preserves the form library's values. With React Hook Form, avoid adding `disabled` to registered inputs solely for pending state: it may remove their submitted values. Portaled or custom non-native controls may need explicit disabled props; verify their actual behavior.
- Keep the existing duplicate-submission guard. A spinner, disabled CSS or `aria-disabled` alone does not prevent Enter or rapid duplicate requests. Do not add automatic retries or delayed/offline resubmission as a UX fix.
- Keep input values on validation/network errors; clear sensitive values only according to the existing successful-flow/unmount policy. Never log form credentials or persist them in storage.
- Re-enable controls before focusing server-invalid fields; focusing a disabled input will fail. Keep local validation focus behavior intact. Retain labels, descriptions and error announcements.

## This repository's reusable pattern

When these components are present, use:

```tsx
<AuthForm submitting={busy} onSubmit={handleFormSubmit}>
  <FormInput label="Email" {...register("email")} />
  <ButtonV2 type="submit" loading={busy} disabled={unavailable}>
    {busy ? "Menyimpan…" : "Simpan"}
  </ButtonV2>
</AuthForm>
```

`components/forms/auth-form.tsx` owns the disabled fieldset. `components/shared/button-v2.tsx` owns loading feedback. `InputV2` retains the base input/ref and password toggle. Domain validation, API calls and navigation belong to the feature. Resolve the repository's actual source paths rather than assuming this tree in other projects.

## Check the change

Use existing tests/tools to check pending and idle states, preserved attributes/values, password toggle lock, one request on repeated submit, recovery after rejection, and server-field focus after unlocking. Do not create real business transactions for validation. Distinguish rendered markup checks from browser interaction checks; state any unverified behavior. Run the affected typecheck and lint checks.
