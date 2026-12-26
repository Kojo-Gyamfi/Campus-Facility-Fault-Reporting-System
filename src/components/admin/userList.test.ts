import { describe, expect, it } from "vitest";
import type { Role, Trade } from "@/lib/types";
import { searchUsers, sortUsers, technicianOptions, tradeOf } from "./userList";

function user(id: string, name: string, role: Role, extra: { email?: string; trade?: Trade } = {}) {
  return { id, name, role, email: extra.email ?? `${id}@campus.test`, trade: extra.trade };
}

describe("sortUsers", () => {
  it("orders admins, then technicians, then students, each by name", () => {
    const sorted = sortUsers([
      user("s2", "zara", "student"),
      user("t1", "Kofi", "technician"),
      user("s1", "Ama", "student"),
      user("a1", "Yaw", "admin"),
      user("t2", "efua", "technician"),
    ]);
    expect(sorted.map((u) => u.id)).toEqual(["a1", "t2", "t1", "s1", "s2"]);
  });

  it("uses email to order people with the same name", () => {
    const sorted = sortUsers([
      user("b", "Ama", "student", { email: "b@campus.test" }),
      user("a", "Ama", "student", { email: "a@campus.test" }),
    ]);
    expect(sorted.map((u) => u.id)).toEqual(["a", "b"]);
  });
});

describe("searchUsers", () => {
  const users = [
    user("1", "Ama Mensah", "student", { email: "ama@campus.test" }),
    user("2", "Kofi Boateng", "technician", { email: "kboateng@campus.test" }),
  ];

  it("matches name or email, ignoring case and spaces around the query", () => {
    expect(searchUsers(users, "  MENSAH ").map((u) => u.id)).toEqual(["1"]);
    expect(searchUsers(users, "kboat").map((u) => u.id)).toEqual(["2"]);
    expect(searchUsers(users, "campus.test").map((u) => u.id)).toEqual(["1", "2"]);
  });

  it("keeps everyone for an empty query and no one for no match", () => {
    expect(searchUsers(users, " ")).toHaveLength(2);
    expect(searchUsers(users, "nobody")).toEqual([]);
  });
});

describe("tradeOf", () => {
  it("falls back to general when no valid trade is stored", () => {
    expect(tradeOf({ trade: "plumbing" })).toBe("plumbing");
    expect(tradeOf({})).toBe("general");
    expect(tradeOf({ trade: "welding" as Trade })).toBe("general");
  });
});

describe("technicianOptions", () => {
  const technicians = [
    user("t2", "Kofi", "technician", { trade: "plumbing" }),
    user("t1", "Efua", "technician", { trade: "electrical" }),
    user("t3", "", "technician", { email: "nameless@campus.test" }),
  ];

  it('sorts by name and labels each option "Name · Trade"', () => {
    expect(technicianOptions(technicians, null)).toEqual([
      { id: "t1", name: "Efua", label: "Efua · Electrical" },
      { id: "t2", name: "Kofi", label: "Kofi · Plumbing" },
      { id: "t3", name: "nameless@campus.test", label: "nameless@campus.test · General" },
    ]);
  });

  it("leaves out the excluded technician", () => {
    expect(technicianOptions(technicians, "t2").map((o) => o.id)).toEqual(["t1", "t3"]);
  });
});
