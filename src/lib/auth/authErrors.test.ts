import { describe, expect, it } from "vitest";
import { GENERIC_AUTH_ERROR, authErrorCode, authErrorField, authErrorMessage } from "./authErrors";

/** Firebase errors are objects with a string `code`. */
const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe("authErrorMessage", () => {
  it.each(["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"])(
    "hides which part was wrong for %s",
    (code) => {
      expect(authErrorMessage(firebaseError(code))).toBe("Incorrect email or password.");
    },
  );

  it("asks for a valid email address", () => {
    expect(authErrorMessage(firebaseError("auth/invalid-email"))).toBe("Enter a valid email address.");
  });

  it("explains an email that is already registered", () => {
    expect(authErrorMessage(firebaseError("auth/email-already-in-use"))).toBe(
      "An account with this email already exists. Sign in or reset your password.",
    );
  });

  it.each(["auth/weak-password", "auth/password-does-not-meet-requirements"])(
    "asks for a stronger password for %s",
    (code) => {
      expect(authErrorMessage(firebaseError(code))).toMatch(/choose a stronger password/i);
    },
  );

  it("explains rate limiting", () => {
    expect(authErrorMessage(firebaseError("auth/too-many-requests"))).toBe(
      "Too many attempts. Wait a few minutes or reset your password.",
    );
  });

  it("explains a connection problem", () => {
    expect(authErrorMessage(firebaseError("auth/network-request-failed"))).toMatch(/connect/i);
  });

  it("points a disabled account to the facilities office", () => {
    expect(authErrorMessage(firebaseError("auth/user-disabled"))).toMatch(/facilities office/i);
  });

  it("falls back to a generic message for unknown codes", () => {
    expect(authErrorMessage(firebaseError("auth/something-new"))).toBe(GENERIC_AUTH_ERROR);
  });

  it.each([undefined, null, "boom", 42, new Error("no code"), { code: 7 }, {}])(
    "never throws and stays generic for %p",
    (value) => {
      expect(authErrorMessage(value)).toBe(GENERIC_AUTH_ERROR);
    },
  );

  it("accepts plain objects with a code", () => {
    expect(authErrorMessage({ code: "auth/invalid-email" })).toBe("Enter a valid email address.");
  });

  it("does not treat inherited object keys as codes", () => {
    expect(authErrorMessage({ code: "constructor" })).toBe(GENERIC_AUTH_ERROR);
  });
});

describe("authErrorCode", () => {
  it("reads a string code and ignores anything else", () => {
    expect(authErrorCode(firebaseError("auth/user-disabled"))).toBe("auth/user-disabled");
    expect(authErrorCode({ code: 404 })).toBeNull();
    expect(authErrorCode("auth/user-disabled")).toBeNull();
    expect(authErrorCode(null)).toBeNull();
  });
});

describe("authErrorField", () => {
  it("links email problems to the email field", () => {
    expect(authErrorField(firebaseError("auth/invalid-email"))).toBe("email");
    expect(authErrorField(firebaseError("auth/email-already-in-use"))).toBe("email");
  });

  it("links password strength problems to the password field", () => {
    expect(authErrorField(firebaseError("auth/weak-password"))).toBe("password");
    expect(authErrorField(firebaseError("auth/password-does-not-meet-requirements"))).toBe("password");
  });

  it("keeps sign-in failures at form level so they do not reveal which part was wrong", () => {
    expect(authErrorField(firebaseError("auth/invalid-credential"))).toBeNull();
    expect(authErrorField(firebaseError("auth/too-many-requests"))).toBeNull();
    expect(authErrorField(undefined)).toBeNull();
  });
});
