import { describe, expect, it } from "vitest";
import {
  MIN_PASSWORD_LENGTH,
  confirmPasswordError,
  currentPasswordError,
  emailError,
  newPasswordError,
} from "./formChecks";

describe("emailError", () => {
  it("asks for an email when the field is empty or blank", () => {
    expect(emailError("")).toBe("Enter your email address.");
    expect(emailError("   ")).toBe("Enter your email address.");
  });

  it("rejects text that is not an email address", () => {
    expect(emailError("ama")).toBe("Enter a valid email address.");
    expect(emailError("ama@")).toBe("Enter a valid email address.");
    expect(emailError("ama@campus")).toBe("Enter a valid email address.");
  });

  it("accepts a normal address, ignoring surrounding spaces", () => {
    expect(emailError("ama.mensah@students.campus.edu")).toBeUndefined();
    expect(emailError("  kofi@campus.edu ")).toBeUndefined();
  });
});

describe("currentPasswordError", () => {
  it("only checks that a password was entered", () => {
    expect(currentPasswordError("")).toBe("Enter your password.");
    expect(currentPasswordError("x")).toBeUndefined();
  });
});

describe("newPasswordError", () => {
  it("requires a password", () => {
    expect(newPasswordError("")).toBe("Choose a password.");
  });

  it(`requires at least ${MIN_PASSWORD_LENGTH} characters`, () => {
    expect(newPasswordError("a".repeat(MIN_PASSWORD_LENGTH - 1))).toBe(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    expect(newPasswordError("a".repeat(MIN_PASSWORD_LENGTH))).toBeUndefined();
  });
});

describe("confirmPasswordError", () => {
  it("asks for the password again when empty", () => {
    expect(confirmPasswordError("secret123", "")).toBe("Enter your password again.");
  });

  it("requires an exact match", () => {
    expect(confirmPasswordError("secret123", "secret124")).toBe("The passwords do not match.");
    expect(confirmPasswordError("secret123", "secret123")).toBeUndefined();
  });
});
