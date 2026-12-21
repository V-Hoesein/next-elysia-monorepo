import axios from "axios";

export type User = { id: string; name: string; email: string };
export class AuthError extends Error {
  constructor(public status: number, public code?: string, public retryAfter?: string | null) {
    super("Authentication request failed");
  }
}

function failure(error: unknown): never {
  if (!axios.isAxiosError(error) || !error.response) throw error;
  const { status, data: body, headers } = error.response;
  const code = body && typeof body === "object" && "code" in body && typeof body.code === "string" ? body.code : undefined;
  const retryAfter = headers["retry-after"];
  throw new AuthError(status, code, typeof retryAfter === "string" ? retryAfter : undefined);
}

export async function currentUser(signal?: AbortSignal): Promise<User | null> {
  let body: unknown;
  try {
    const response = await axios.get<unknown>("/api/v1/me", { signal, headers: { "Cache-Control": "no-store" } });
    body = response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    return failure(error);
  }
  if (!body || typeof body !== "object" || !("success" in body) || body.success !== true || !("data" in body) || !body.data || typeof body.data !== "object" || !("id" in body.data) || typeof body.data.id !== "string" || !("name" in body.data) || typeof body.data.name !== "string" || !("email" in body.data) || typeof body.data.email !== "string") throw new Error("Invalid user response");
  return { id: body.data.id, name: body.data.name, email: body.data.email };
}

export async function signIn(email: string, password: string): Promise<void> {
  try { await axios.post("/api/v1/auth/sign-in/email", { email, password }); }
  catch (error) { failure(error); }
}

export async function signUp(name: string, email: string, password: string): Promise<void> {
  try { await axios.post("/api/v1/auth/sign-up/email", { name, email, password }); }
  catch (error) { failure(error); }
}
