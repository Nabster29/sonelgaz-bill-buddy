/** Which message to show when creating an account or signing in fails. */
export type AuthProblem =
  | "authFailed"
  | "confirmFirst"
  | "emailRefused"
  | "emailTaken"
  | "passwordWeak"
  | "tooManyTries"
  | "noConnection"
  | "signUpFailed";

type Failure = { code?: unknown; status?: unknown; message?: unknown; name?: unknown };

export function authProblem(mode: "in" | "up", error: unknown): AuthProblem {
  const failure: Failure = typeof error === "object" && error !== null ? error : {};
  const code = typeof failure.code === "string" ? failure.code : "";
  const message = typeof failure.message === "string" ? failure.message.toLowerCase() : "";

  if (failure.name === "AuthRetryableFetchError" || failure.status === 0) return "noConnection";
  if (failure.status === 429 || code.startsWith("over_")) return "tooManyTries";
  if (mode === "in") return code === "email_not_confirmed" ? "confirmFirst" : "authFailed";

  if (code === "weak_password") return "passwordWeak";
  if (code === "user_already_exists" || code === "email_exists") return "emailTaken";
  // The backend refuses placeholder or mistyped domains with a plain message and no code.
  if (code === "email_address_invalid" || code === "email_address_not_authorized" || message.includes("email address")) {
    return "emailRefused";
  }
  return "signUpFailed";
}
