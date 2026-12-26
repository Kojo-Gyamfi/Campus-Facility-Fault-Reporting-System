import { describe, expect, it } from "vitest";
import { EMAIL_TEMPLATES } from "@/lib/types";
import { escapeHtml, renderEmail, reportLink } from "./templates";

const report = {
  id: "abc123",
  reference: "FLT-0007",
  buildingName: "Volta Hall",
  location: "Room 12",
  status: "resolved" as const,
  note: "Replaced the <b>socket</b>.",
};
const recipient = { name: "Ama", email: "ama@example.com" };

describe("email templates", () => {
  it("uses the subject lines from the plan", () => {
    const subjects = Object.fromEntries(
      EMAIL_TEMPLATES.map((t) => [t, renderEmail(t, report, recipient, "http://localhost:3000").subject]),
    );
    expect(subjects).toEqual({
      submitted: "We received your report FLT-0007",
      assigned: "Your report FLT-0007 has been assigned",
      jobAssigned: "New job assigned: FLT-0007",
      resolved: "Your report FLT-0007 has been resolved",
      rejected: "Update on your report FLT-0007",
    });
  });

  it("includes greeting, reference, place, status, note and link in the text body", () => {
    const { text } = renderEmail("resolved", report, recipient, "https://faults.example.edu/");
    expect(text).toContain("Hello Ama,");
    expect(text).toContain("Reference: FLT-0007");
    expect(text).toContain("Building: Volta Hall");
    expect(text).toContain("Location: Room 12");
    expect(text).toContain("Status: Resolved");
    expect(text).toContain("Resolution note: Replaced the <b>socket</b>.");
    expect(text).toContain("https://faults.example.edu/reports/abc123");
  });

  it("escapes user text in the HTML body", () => {
    const { html } = renderEmail("resolved", report, recipient, "http://localhost:3000");
    expect(html).toContain("Replaced the &lt;b&gt;socket&lt;/b&gt;.");
    expect(html).not.toContain("<b>socket</b>");
  });

  it("leaves out the note row when there is no note", () => {
    const { text } = renderEmail("submitted", { ...report, status: "submitted", note: undefined }, recipient, "");
    expect(text).not.toContain("Note:");
    expect(text).toContain("http://localhost:3000/reports/abc123");
  });

  it("escapeHtml and reportLink handle edge cases", () => {
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
    expect(reportLink("http://x.test///", "a b")).toBe("http://x.test/reports/a%20b");
  });
});
