import type { Applicant } from "../domain/schemas";
import type { UIStrings } from "./i18n";
import type { LocaleName } from "./types";

function formatDate(value: string, locale: LocaleName): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale === "de" ? "de-DE" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Pure formatter: one applicant record as clean plain text, omitting empty optional fields. */
export function formatApplicantPlainText(
  applicant: Applicant,
  locale: LocaleName,
  strings: UIStrings,
): string {
  const lines: string[] = [
    applicant.name,
    `${strings.emailLabel}: ${applicant.email}`,
    `${strings.filterRole}: ${strings.roleLabel[applicant.roleId]}`,
    `${strings.csvHeaders.stage}: ${strings.stageLabel[applicant.stage]}`,
    `${strings.rating(applicant.rating)}`,
    `${strings.appliedLabel}: ${formatDate(applicant.appliedAt, locale)}`,
  ];

  const reason = applicant.rejectionReason?.trim();
  if (reason) {
    lines.push(`${strings.csvHeaders.rejectionReason}: ${reason}`);
  }

  if (applicant.notes.length > 0) {
    lines.push("", `${strings.notesHeading}:`);
    for (const note of applicant.notes) {
      lines.push(`- ${note.body} (${formatDate(note.createdAt, locale)})`);
    }
  }

  return lines.join("\n");
}
