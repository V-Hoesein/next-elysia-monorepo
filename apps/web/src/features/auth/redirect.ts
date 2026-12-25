export function safeCallbackURL(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  try {
    const parsed = new URL(value, "https://local.invalid");
    if (parsed.origin !== "https://local.invalid" || /^\/sign-(in|up)\/?$/i.test(parsed.pathname) || parsed.pathname.includes("%")) return "/";
    return parsed.pathname + parsed.search + parsed.hash;
  } catch { return "/"; }
}
