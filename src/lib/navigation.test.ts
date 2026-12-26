import { describe, expect, it } from "vitest";
import { formatHours, hoursBetween } from "./format";
import { HOME_PATH, NAV_LINKS, isActiveLink, safeNextPath } from "./navigation";

describe("home page per role", () => {
  it("sends each role to its own home", () => {
    expect(HOME_PATH).toEqual({ student: "/reports", technician: "/jobs", admin: "/admin" });
  });

  it("shows each role only its own links", () => {
    expect(NAV_LINKS.student.map((l) => l.href)).toEqual(["/reports", "/reports/new"]);
    expect(NAV_LINKS.technician.map((l) => l.href)).toEqual(["/jobs"]);
    expect(NAV_LINKS.admin.every((l) => l.href.startsWith("/admin"))).toBe(true);
  });
});

describe("safeNextPath", () => {
  it("keeps paths inside the app", () => {
    expect(safeNextPath("/reports/abc123")).toBe("/reports/abc123");
    expect(safeNextPath("/admin?status=submitted")).toBe("/admin?status=submitted");
    expect(safeNextPath("/reports/./abc")).toBe("/reports/abc");
    expect(safeNextPath("/admin/reports/x#history")).toBe("/admin/reports/x#history");
  });

  it("refuses anything that could leave the app or loop", () => {
    for (const bad of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "reports", "/login", "/register?x=1", "/a\nb", "/.//evil.example", "/x/..//evil.example", "/a\\b", "/login/"]) {
      expect(safeNextPath(bad)).toBeNull();
    }
  });
});

describe("isActiveLink", () => {
  it("highlights the right link", () => {
    expect(isActiveLink("/reports", "/reports")).toBe(true);
    expect(isActiveLink("/reports", "/reports/abc")).toBe(true);
    expect(isActiveLink("/reports", "/reports/new")).toBe(false);
    expect(isActiveLink("/reports/new", "/reports/new")).toBe(true);
    expect(isActiveLink("/admin", "/admin")).toBe(true);
    expect(isActiveLink("/admin", "/admin/users")).toBe(false);
    expect(isActiveLink("/admin/users", "/admin/users")).toBe(true);
  });
});

describe("durations", () => {
  const at = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) });

  it("computes hours between two timestamps", () => {
    expect(hoursBetween(at(0), at(3 * 3_600_000))).toBe(3);
    expect(hoursBetween(null, at(1))).toBeNull();
    expect(hoursBetween(at(10), at(0))).toBeNull();
  });

  it("formats durations for people", () => {
    expect(formatHours(null)).toBe("—");
    expect(formatHours(0.5)).toBe("30 min");
    expect(formatHours(3.46)).toBe("3.5 hours");
    expect(formatHours(72)).toBe("3 days");
  });
});
