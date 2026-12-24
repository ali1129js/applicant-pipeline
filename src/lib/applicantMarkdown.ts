import type { Applicant } from "../domain/schemas";
import { escapeMarkdownCell } from "./boardMarkdown";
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

/** Keeps a free-text value on one Markdown line. */
function oneLine(value: string): string {
  return escapeMarkdownCell(value).replace(/\s+/g, " ").trim();
}

/**
 * APP-30: pure formatter for one applicant as Markdown, in the current language:
 * name as heading, email, role, stage, rating, applied date, rejection reason if any,
 * and notes with their dates. Empty optional parts are left out.
 */
export function applicantMarkdown(
  applicant: Applicant,
  locale: LocaleName,
  strings: UIStrings,
): string {
  const lines: string[] = [
    `# ${oneLine(applicant.name)}`,
    "",
    `- **${strings.emailLabel}:** ${oneLine(applicant.email)}`,
    `- **${strings.filterRole}:** ${oneLine(strings.roleLabel[applicant.roleId])}`,
    `- **${strings.csvHeaders.stage}:** ${oneLine(strings.stageLabel[applicant.stage])}`,
    `- **${strings.csvHeaders.rating}:** ${oneLine(strings.rating(applicant.rating))}`,
    `- **${strings.appliedLabel}:** ${formatDate(applicant.appliedAt, locale)}`,
  ];

  const reason = applicant.rejectionReason?.trim();
  if (reason) {
    lines.push(`- **${strings.csvHeaders.rejectionReason}:** ${oneLine(reason)}`);
  }

  if (applicant.notes.length > 0) {
    lines.push("", `## ${strings.notesHeading}`, "");
    for (const note of applicant.notes) {
      lines.push(`- ${oneLine(note.body)} (${formatDate(note.createdAt, locale)})`);
    }
  }

  return `${lines.join("\n")}\n`;
}

/** APP-30: file name for one applicant, e.g. applicant-app-1.md. */
export function applicantMarkdownFileName(applicant: Pick<Applicant, "id">): string {
  return `applicant-${applicant.id}.md`;
}

/** APP-30: downloads one applicant as a Markdown (.md) file. */
export function downloadApplicantMarkdown(
  applicant: Applicant,
  locale: LocaleName,
  strings: UIStrings,
): void {
  const markdown = applicantMarkdown(applicant, locale, strings);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = applicantMarkdownFileName(applicant);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
