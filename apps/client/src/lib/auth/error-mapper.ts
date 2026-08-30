import type { AuthError } from "@supabase/supabase-js";

// Key trong namespace "auth.errors" của messages/<locale>.json
export type AuthErrorKey =
  | "invalidCredentials"
  | "emailAlreadyExists"
  | "emailNotVerified"
  | "weakPassword"
  | "invalidEmail"
  | "rateLimited"
  | "sessionExpired"
  | "resetLinkExpired"
  | "networkError"
  | "unknown";

// Match theo error.code trước (ổn định qua các bản SDK), error.message chỉ
// dùng làm fallback khi code không có (vd lỗi network trước khi có response).
// Danh sách code: @supabase/auth-js/dist/.../lib/error-codes.d.ts
const CODE_TO_KEY: Record<string, AuthErrorKey> = {
  invalid_credentials: "invalidCredentials",
  email_exists: "emailAlreadyExists",
  user_already_exists: "emailAlreadyExists",
  identity_already_exists: "emailAlreadyExists",
  email_not_confirmed: "emailNotVerified",
  weak_password: "weakPassword",
  email_address_invalid: "invalidEmail",
  validation_failed: "invalidEmail",
  over_request_rate_limit: "rateLimited",
  over_email_send_rate_limit: "rateLimited",
  over_sms_send_rate_limit: "rateLimited",
  session_expired: "sessionExpired",
  session_not_found: "sessionExpired",
  refresh_token_not_found: "sessionExpired",
  refresh_token_already_used: "sessionExpired",
  otp_expired: "resetLinkExpired",
  flow_state_expired: "resetLinkExpired",
  flow_state_not_found: "resetLinkExpired",
};

export function mapAuthError(error: AuthError): AuthErrorKey {
  if (error.name === "AuthRetryableFetchError") {
    return "networkError";
  }

  if (error.code && CODE_TO_KEY[error.code]) {
    return CODE_TO_KEY[error.code];
  }

  // Fallback khi SDK không trả code (vd lỗi xảy ra trước khi có response từ
  // server) — không đoán message, chỉ bắt case rõ ràng nhất rồi trả "unknown".
  if (/invalid login credentials/i.test(error.message)) {
    return "invalidCredentials";
  }

  return "unknown";
}
