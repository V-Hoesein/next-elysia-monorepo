import { expect, test } from "bun:test";
import { signInSchema, signUpSchema } from "./schemas";

test("sign in trims email but leaves password unchanged", () => {
  expect(signInSchema.parse({ email: "  user@example.com  ", password: " pass " })).toEqual({ email: "user@example.com", password: " pass " });
  expect(signInSchema.safeParse({ email: "bad", password: "" }).success).toBe(false);
});

test("sign up validates password bounds and confirmation", () => {
  const valid = { name: "  User  ", email: "user@example.com", password: " password ", confirmation: " password " };
  expect(signUpSchema.parse(valid)).toEqual({ ...valid, name: "User" });
  for (const password of ["1234567", "a".repeat(129)]) {
    expect(signUpSchema.safeParse({ ...valid, password, confirmation: password }).success).toBe(false);
  }
  const mismatch = signUpSchema.safeParse({ ...valid, confirmation: "different" });
  expect(mismatch.success).toBe(false);
  if (!mismatch.success) expect(mismatch.error.issues.some((issue) => issue.path[0] === "confirmation")).toBe(true);
});
