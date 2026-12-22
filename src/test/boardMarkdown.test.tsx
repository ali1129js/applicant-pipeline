import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import type { Applicant } from "../domain/schemas";
import { boardSummaryMarkdown, escapeMarkdownCell } from "../lib/boardMarkdown";
import { DEMO_TODAY } from "../lib/demo";
import { DEFAULT_FILTERS } from "../lib/filters";
import { STRINGS } from "../lib/i18n";

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

const seeded = () => generateApplicants({ referenceDate: DEMO_TODAY });

describe("boardSummaryMarkdown (APP-22)", () => {
  it("escapes pipes and newlines in cells", () => {
    expect(escapeMarkdownCell("a|b\nc")).toBe("a\\|b c");
  });

  it("counts every column and lists all applicants with default filters (EN)", () => {
    const all = seeded();
    const md = boardSummaryMarkdown(all, DEFAULT_FILTERS, STRINGS.en, DEMO_TODAY);
    expect(md.startsWith("# Board summary\n")).toBe(true);
    expect(md).toContain("## Filtered applicants (" + all.length + ")");
    const applied = all.filter((a) => a.stage === "applied").length;
    expect(md).toContain("| " + STRINGS.en.stageLabel.applied + " | " + applied + " |");
    expect(md).toContain(all[0]!.name);
  });

  it("respects active filters and localizes in DE", () => {
    const all = seeded();
    const target = all[0]!;
    const md = boardSummaryMarkdown(
      all,
      { ...DEFAULT_FILTERS, query: target.name },
      STRINGS.de,
      DEMO_TODAY,
    );
    expect(md).toContain("# Board-Zusammenfassung");
    expect(md).toContain("## Gefilterte Bewerbungen (1)");
    expect(md).toContain(STRINGS.de.roleLabel[target.roleId]);
  });

  it("shows an empty-state line when nothing matches", () => {
    const md = boardSummaryMarkdown(
      seeded(),
      { ...DEFAULT_FILTERS, query: "zzz-no-match-zzz" },
      STRINGS.en,
      DEMO_TODAY,
    );
    expect(md).toContain(STRINGS.en.summaryNone);
  });

  it("escapes risky names", () => {
    const first: Applicant = seeded()[0]!;
    const md = boardSummaryMarkdown(
      [{ ...first, name: "Pipe | Name" }],
      DEFAULT_FILTERS,
      STRINGS.en,
      DEMO_TODAY,
    );
    expect(md).toContain("Pipe \\| Name");
  });
});

describe("Copy summary UI (APP-22)", () => {
  it("copies filtered Markdown and announces it politely in EN and DE", async () => {
    const user = userEvent.setup();
    const all = seeded();
    const target = all[0]!;
    render(<App now={DEMO_TODAY} initialApplicants={all} />);
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    await user.type(screen.getByPlaceholderText(STRINGS.en.searchPlaceholder), target.name);
    await user.click(screen.getByRole("button", { name: STRINGS.en.copySummary }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0]![0];
    expect(copied).toContain("## Filtered applicants (1)");
    expect(copied).toContain(target.name);
    expect(await screen.findByRole("status")).toHaveTextContent(STRINGS.en.copySummarySuccess);

    await user.click(screen.getByRole("button", { name: STRINGS.en.localeDe }));
    await user.click(screen.getByRole("button", { name: STRINGS.de.copySummary }));
    expect(writeText.mock.calls[1]![0]).toContain("# Board-Zusammenfassung");
    expect(await screen.findByRole("status")).toHaveTextContent(STRINGS.de.copySummarySuccess);
  });
});
