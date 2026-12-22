import type { Applicant } from "../domain/schemas";
import { daysInStage } from "../domain/moves";
import type { UIStrings } from "./i18n";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapes one CSV cell per RFC 4180 and neutralizes spreadsheet formula prefixes
 * (=, +, -, @, tab, CR) by prepending a single quote.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function applicantsToCsv(
  applicants: readonly Applicant[],
  strings: UIStrings,
  now: Date,
): string {
  const h = strings.csvHeaders;
  const headerRow = [
    h.name,
    h.email,
    h.role,
    h.stage,
    h.rating,
    h.daysInStage,
    h.appliedAt,
    h.notes,
    h.rejectionReason,
  ]
    .map(escapeCsvCell)
    .join(",");

  const dataRows = applicants.map((applicant) => {
    const notesText = applicant.notes.map((n) => n.body).join(" | ");
    return [
      applicant.name,
      applicant.email,
      strings.roleLabel[applicant.roleId],
      strings.stageLabel[applicant.stage],
      applicant.rating,
      daysInStage(applicant, now),
      applicant.appliedAt.slice(0, 10),
      notesText,
      applicant.rejectionReason ?? "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [headerRow, ...dataRows].join("\r\n");
}

export function downloadApplicantsCsv(
  applicants: readonly Applicant[],
  strings: UIStrings,
  now: Date = new Date(),
): void {
  const csv = applicantsToCsv(applicants, strings, now);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const day = now.toISOString().slice(0, 10);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `applicant-pipeline-filtered-${day}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
