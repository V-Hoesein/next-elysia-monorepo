import { AuthError } from "./api";

export function loginError(error: unknown): string {
  if (!(error instanceof AuthError)) return "Tidak dapat terhubung. Periksa koneksi lalu coba lagi.";
  if (error.status === 401 && error.code === "INVALID_EMAIL_OR_PASSWORD") return "Email atau kata sandi tidak sesuai.";
  if (error.status === 429) return "Terlalu banyak percobaan. Tunggu sebelum mencoba lagi.";
  if (error.status === 403) return "Permintaan ditolak. Periksa alamat aplikasi atau hubungi administrator.";
  if (error.status === 400 || error.status === 422) return "Periksa email dan kata sandi, lalu coba lagi.";
  return "Layanan sedang tidak tersedia. Coba lagi.";
}
