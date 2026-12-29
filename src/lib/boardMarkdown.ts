import { STAGES, type Applicant } from "../domain/schemas";
import { matchesFilters, sortApplicants, type BoardFilters } from "./filters";
import type { UIStrings } from "./i18n";

/** Escapes characters that would break a Markdown table cell. */
export function escapeMarkdownCell(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/** Pure formatter: board summary as Markdown, respecting the active filters. */
export function boardSummaryMarkdown(
  applicants: readonly Applicant[],
  filters: BoardFilters,
  strings: UIStrings,
  now: Date,
): string {
  const filtered = sortApplicants(
    applicants.filter((applicant) => matchesFilters(applicant, filters, now)),
    filters.sort,
    now,
  );
  const lines: string[] = [`# ${strings.summaryTitle}`, "", `## ${strings.summaryCounts}`, ""];
  lines.push(`| ${strings.summaryColStage} | ${strings.summaryColCount} |`, "| --- | ---: |");
  for (const stage of STAGES) {
    const count = filtered.filter((applicant) => applicant.stage === stage).length;
    lines.push(`| ${escapeMarkdownCell(strings.stageLabel[stage])} | ${count} |`);
  }
  lines.push("", `## ${strings.summaryApplicants} (${filtered.length})`, "");
  if (filtered.length === 0) {
    lines.push(strings.summaryNone);
  } else {
    lines.push(
      `| ${strings.summaryColName} | ${strings.summaryColRole} | ${strings.summaryColStage} | ${strings.summaryColRating} |`,
      "| --- | --- | --- | ---: |",
    );
    for (const a of filtered) {
      lines.push(
        `| ${escapeMarkdownCell(a.name)} | ${escapeMarkdownCell(strings.roleLabel[a.roleId])} | ${escapeMarkdownCell(strings.stageLabel[a.stage])} | ${a.rating} |`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

/** File name for the downloaded board summary, e.g. applicant-pipeline-summary-2026-12-24.md. */
export function boardMarkdownFileName(now: Date): string {
  return `applicant-pipeline-summary-${now.toISOString().slice(0, 10)}.md`;
}

/**
 * APP-26: downloads the board summary (same Markdown as the APP-22 copy action)
 * as a .md file, following the download pattern in csvExport.ts.
 */
export function downloadBoardMarkdown(
  applicants: readonly Applicant[],
  filters: BoardFilters,
  strings: UIStrings,
  now: Date = new Date(),
): void {
  const markdown = boardSummaryMarkdown(applicants, filters, strings, now);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = boardMarkdownFileName(now);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
