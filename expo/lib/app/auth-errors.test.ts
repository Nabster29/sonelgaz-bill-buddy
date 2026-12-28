import { expect, test } from "bun:test";

import { authProblem } from "./auth-errors";

test("a refused address on sign-up is not reported as a sign-in failure", () => {
  const refused = { code: "unknown", status: 400, message: "This email address is not allowed. Placeholder, reserved, or mistyped domains such as example.com or gmai.com cannot receive email." };
  expect(authProblem("up", refused)).toBe("emailRefused");
  expect(authProblem("up", { code: "email_address_invalid", status: 400 })).toBe("emailRefused");
});

test("sign-up failures name their cause", () => {
  expect(authProblem("up", { code: "weak_password", status: 422 })).toBe("passwordWeak");
  expect(authProblem("up", { code: "user_already_exists", status: 422 })).toBe("emailTaken");
  expect(authProblem("up", { code: "over_email_send_rate_limit", status: 429 })).toBe("tooManyTries");
  expect(authProblem("up", new Error("boom"))).toBe("signUpFailed");
});

test("signing in before opening the email link asks to confirm first", () => {
  expect(authProblem("in", { code: "email_not_confirmed", status: 400 })).toBe("confirmFirst");
  expect(authProblem("in", { code: "invalid_credentials", status: 400 })).toBe("authFailed");
});

test("no connection is reported as such in both modes", () => {
  const offline = { name: "AuthRetryableFetchError", status: 0, message: "Network request failed" };
  expect(authProblem("in", offline)).toBe("noConnection");
  expect(authProblem("up", offline)).toBe("noConnection");
});
