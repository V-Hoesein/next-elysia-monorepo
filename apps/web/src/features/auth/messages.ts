import { AuthError } from "./api";
import axios from "axios";

export function errorMessage(error: unknown): string {
  if (error instanceof AuthError) return error.message;
  if (axios.isAxiosError(error) && !error.response) return "Tidak dapat terhubung. Periksa koneksi lalu coba lagi.";
  return "Respons server tidak dapat diproses. Coba lagi.";
}
