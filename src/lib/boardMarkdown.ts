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
    applicants.filter((applicant) => matchesFilters(applicant, filters)),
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
