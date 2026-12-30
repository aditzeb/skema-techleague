export type SkemaApiErrorCode =
  | "EMAIL_NOT_VERIFIED"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "ACCOUNT_DISABLED"
  | "AI_ACCESS_FROZEN"
  | "DISPOSABLE_EMAIL_BLOCKED"
  | "APP_CHECK_REQUIRED"
  | "UNAUTHENTICATED"
  | "UNKNOWN";

export interface ParsedSkemaApiError {
  readonly code: SkemaApiErrorCode;
  readonly message: string;
}

export class SkemaClientError extends Error {
  readonly parsed: ParsedSkemaApiError;
  readonly details?: Record<string, unknown>;

  constructor(parsed: ParsedSkemaApiError, details?: Record<string, unknown>) {
    super(parsed.message);
    this.name = "SkemaClientError";
    this.parsed = parsed;
    this.details = details;
  }
}

// Menyaring kebocoran nama vendor/model/layanan internal agar tidak pernah tampil di UI
const UPSTREAM_LEAK_REGEX =
  /deepseek|openai|gemini|vertex|genai|nano\s*banana|firebase|gcp|google|cloud|model|internal/i;

const ID_ERROR_MESSAGES: Record<SkemaApiErrorCode, string> = {
  EMAIL_NOT_VERIFIED:
    "Silakan verifikasi alamat email Anda terlebih dahulu sebelum melanjutkan di Skema.",
  QUOTA_EXCEEDED:
    "Batas penggunaan sementara untuk sesi ini telah tercapai. Anda tetap dapat menguji 3 papan contoh atau mencoba lagi sebentar lagi.",
  RATE_LIMITED:
    "Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu beberapa detik lalu coba lagi.",
  ACCOUNT_DISABLED:
    "Akun ini sedang tidak aktif. Silakan gunakan Mode Juri atau akun Google lain.",
  AI_ACCESS_FROZEN:
    "Pembuatan interaktif pada akun ini sedang dijeda sementara.",
  DISPOSABLE_EMAIL_BLOCKED:
    "Domain email sementara tidak didukung. Gunakan email standar atau masuk dengan Google.",
  APP_CHECK_REQUIRED:
    "Muat ulang halaman Skema di peramban Anda untuk menyegarkan sesi.",
  UNAUTHENTICATED:
    "Silakan masuk lewat Mode Juri atau Google terlebih dahulu untuk menjalankan eksekusi agen langsung.",
  UNKNOWN:
    "Terjadi gangguan saat memproses permintaan agen. Silakan coba lagi sebentar lagi.",
};

function extractDetailsObject(error: unknown): Record<string, unknown> | null {
  if (typeof error !== "object" || error === null) return null;
  const details = (error as { details?: unknown }).details;
  if (typeof details === "object" && details !== null) {
    return details as Record<string, unknown>;
  }
  return null;
}

export function parseSkemaApiError(error: unknown): ParsedSkemaApiError {
  if (error instanceof SkemaClientError) {
    return error.parsed;
  }

  const details = extractDetailsObject(error);
  const rawDetailsCode = typeof details?.code === "string" ? details.code : "";
  const rawFirebaseCode =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "";
  const rawMessage =
    typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
      ? error.message.trim()
      : error instanceof Error
        ? error.message.trim()
        : "";

  if (rawDetailsCode === "EMAIL_NOT_VERIFIED" || rawMessage.toLowerCase().includes("verify your email")) {
    return { code: "EMAIL_NOT_VERIFIED", message: ID_ERROR_MESSAGES.EMAIL_NOT_VERIFIED };
  }
  if (rawDetailsCode === "DISPOSABLE_EMAIL_BLOCKED") {
    return { code: "DISPOSABLE_EMAIL_BLOCKED", message: ID_ERROR_MESSAGES.DISPOSABLE_EMAIL_BLOCKED };
  }
  if (rawDetailsCode === "ACCOUNT_DISABLED") {
    return { code: "ACCOUNT_DISABLED", message: ID_ERROR_MESSAGES.ACCOUNT_DISABLED };
  }
  if (rawDetailsCode === "AI_ACCESS_FROZEN") {
    return { code: "AI_ACCESS_FROZEN", message: ID_ERROR_MESSAGES.AI_ACCESS_FROZEN };
  }
  if (rawDetailsCode === "APP_CHECK_REQUIRED") {
    return { code: "APP_CHECK_REQUIRED", message: ID_ERROR_MESSAGES.APP_CHECK_REQUIRED };
  }
  if (rawDetailsCode === "RATE_LIMITED") {
    return { code: "RATE_LIMITED", message: ID_ERROR_MESSAGES.RATE_LIMITED };
  }
  if (rawDetailsCode === "QUOTA_EXCEEDED" || rawFirebaseCode === "functions/resource-exhausted") {
    return { code: "QUOTA_EXCEEDED", message: ID_ERROR_MESSAGES.QUOTA_EXCEEDED };
  }
  if (rawDetailsCode === "UNAUTHENTICATED" || rawFirebaseCode === "functions/unauthenticated") {
    return { code: "UNAUTHENTICATED", message: ID_ERROR_MESSAGES.UNAUTHENTICATED };
  }

  const isSafeMessage = Boolean(rawMessage) && !UPSTREAM_LEAK_REGEX.test(rawMessage);
  return {
    code: "UNKNOWN",
    message: isSafeMessage ? rawMessage : ID_ERROR_MESSAGES.UNKNOWN,
  };
}
