import { z } from "zod";

const email = z.string().trim().min(1, "Masukkan email.").pipe(z.email("Masukkan email yang valid."));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Masukkan kata sandi."),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Masukkan nama."),
  email,
  password: z.string().min(8, "Kata sandi harus 8–128 karakter.").max(128, "Kata sandi harus 8–128 karakter."),
  confirmation: z.string(),
}).refine((value) => value.password === value.confirmation, {
  path: ["confirmation"],
  error: "Kata sandi belum cocok.",
});
