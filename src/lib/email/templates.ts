// Subject and body for each notification email (IMPLEMENTATION_PLAN.md section 7).
// Pure: no I/O, so it can be unit tested.

import { STATUS_LABELS, type EmailTemplate, type Status } from "@/lib/types";

/** What a template needs to know about the report. */
export interface EmailReport {
  id: string;
  reference: string;
  buildingName: string;
  location: string;
  /** The report's new status. */
  status: Status;
  /** The note or reason for this change, if any. */
  note?: string;
}

export interface EmailRecipient {
  email: string;
  name: string;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

interface TemplateCopy {
  subject: (reference: string) => string;
  intro: string;
  noteLabel: string;
}

const COPY: Record<EmailTemplate, TemplateCopy> = {
  submitted: {
    subject: (ref) => `We received your report ${ref}`,
    intro: "Thank you for reporting a fault. The facilities office will review it and assign a technician.",
    noteLabel: "Note",
  },
  assigned: {
    subject: (ref) => `Your report ${ref} has been assigned`,
    intro: "A technician has been assigned to your report.",
    noteLabel: "Assignment",
  },
  jobAssigned: {
    subject: (ref) => `New job assigned: ${ref}`,
    intro: "A new job has been assigned to you.",
    noteLabel: "Assignment",
  },
  resolved: {
    subject: (ref) => `Your report ${ref} has been resolved`,
    intro: "The technician has marked your report as resolved. Please check the fix, then confirm it or reopen the report.",
    noteLabel: "Resolution note",
  },
  rejected: {
    subject: (ref) => `Update on your report ${ref}`,
    intro: "The facilities office has reviewed your report and will not be taking it forward.",
    noteLabel: "Reason",
  },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The link to the report page, built from APP_BASE_URL. */
export function reportLink(baseUrl: string, reportId: string): string {
  const base = (baseUrl || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/reports/${encodeURIComponent(reportId)}`;
}

export function renderEmail(
  template: EmailTemplate,
  report: EmailReport,
  recipient: EmailRecipient,
  baseUrl: string,
): RenderedEmail {
  const copy = COPY[template];
  const link = reportLink(baseUrl, report.id);
  const note = report.note?.trim();
  const status = STATUS_LABELS[report.status];
  const greeting = `Hello ${recipient.name || "there"},`;

  const rows: [string, string][] = [
    ["Reference", report.reference],
    ["Building", report.buildingName],
    ["Location", report.location],
    ["Status", status],
  ];
  if (note) rows.push([copy.noteLabel, note]);

  const text = [
    greeting,
    "",
    copy.intro,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `View the report: ${link}`,
    "",
    "Campus Facility Fault Reporting",
  ].join("\n");

  const tableRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#475569;vertical-align:top">${escapeHtml(label)}</td>` +
        `<td style="padding:4px 0;color:#0f172a">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#0f172a">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:24px">
      <p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 16px">${escapeHtml(copy.intro)}</p>
      <table role="presentation" style="border-collapse:collapse;margin:0 0 20px">${tableRows}</table>
      <p style="margin:0 0 20px">
        <a href="${escapeHtml(link)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:6px">View the report</a>
      </p>
      <p style="margin:0;color:#64748b;font-size:13px">Campus Facility Fault Reporting</p>
    </div>
  </body>
</html>`;

  return { subject: copy.subject(report.reference), text, html };
}
