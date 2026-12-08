import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Board } from "../components/Board";
import { generateApplicants } from "../domain/seed";
import { STAGES } from "../domain/schemas";
import { DEMO_TODAY } from "../lib/demo";
import { DEFAULT_FILTERS } from "../lib/filters";
import { STRINGS } from "../lib/i18n";

const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

/** Returns the declaration bodies of every rule whose selector list matches exactly. */
function ruleBodies(selector: string, source = css): string[] {
  const bodies: string[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of source.matchAll(rule)) {
    const selectors = (match[1] ?? "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split(",")
      .map((part) => part.trim());
    if (selectors.includes(selector)) bodies.push(match[2] ?? "");
  }
  return bodies;
}

function desktopMedia(): string {
  const start = css.indexOf("@media (min-width: 72rem)");
  expect(start).toBeGreaterThan(-1);
  // Grab the block by brace matching.
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    if (depth === 0) return css.slice(start, i + 1);
  }
  throw new Error("unterminated media block");
}

describe("board columns", () => {
  it("passes the stage count to CSS so the column template follows STAGES", () => {
    render(
      <Board
        applicants={generateApplicants({ referenceDate: DEMO_TODAY })}
        now={DEMO_TODAY}
        strings={STRINGS.en}
        filters={DEFAULT_FILTERS}
        onMove={() => undefined}
        onOpen={() => undefined}
      />,
    );
    const board = screen.getByTestId("board");
    expect(board.querySelectorAll(".board-column")).toHaveLength(STAGES.length);
    expect(board.style.getPropertyValue("--stage-count")).toBe(String(STAGES.length));
  });

  it("shares the width equally on desktop with minmax(0, 1fr) tracks", () => {
    const [board] = ruleBodies(".board", desktopMedia());
    expect(board).toBeDefined();
    expect(board).toMatch(
      /grid-template-columns:\s*repeat\(\s*var\(--stage-count(?:,\s*\d+)?\)\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/,
    );
  });

  it("lets columns shrink below their content width", () => {
    const columns = ruleBodies(".board-column");
    expect(columns.length).toBeGreaterThan(0);
    const joined = columns.join("\n");
    expect(joined).toMatch(/min-width:\s*0\s*;/);
    expect(joined).not.toMatch(/min-width:\s*(?!0)\d/);
    expect(joined).not.toMatch(/flex:\s*[^;]*\d+rem/);
  });

  it("keeps the board as the containing block so hidden labels cannot widen the page", () => {
    const [board] = ruleBodies(".board");
    expect(board).toMatch(/position:\s*relative\s*;/);
  });
});
