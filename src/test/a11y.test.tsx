import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS } from "../lib/i18n";

const seed = generateApplicants({ referenceDate: DEMO_TODAY });
const applied = seed.find((row) => row.stage === "applied");
const sample = seed.find((row) => row.notes.length === 0) ?? seed[0];
if (!applied || !sample) throw new Error("seed missing rows");

// jsdom has no layout, so colour contrast cannot be judged here. Every other rule of these tags
// runs, and no rule is switched off to make the test pass.
const OPTIONS: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
  rules: { "color-contrast": { enabled: false } },
};

async function violations(): Promise<string[]> {
  const results = await axe.run(document.body, OPTIONS);
  return results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
  );
}

describe("axe: board, detail drawer and dialogs (APP-14)", () => {
  it("finds no violations on the board", async () => {
    render(<App initialApplicants={seed} />);
    expect(screen.getByTestId("board")).toBeInTheDocument();
    expect(await violations()).toEqual([]);
  });

  it("finds no violations with the detail drawer open", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(sample.name) }));
    expect(screen.getByRole("dialog", { name: sample.name })).toBeInTheDocument();
    expect(await violations()).toEqual([]);
  });

  it("finds no violations with the reject-reason dialog open", async () => {
    const user = userEvent.setup();
    render(<App initialApplicants={seed} />);
    await user.selectOptions(
      screen.getByRole("combobox", { name: STRINGS.en.moveTo(applied.name) }),
      "rejected",
    );
    expect(screen.getByRole("dialog", { name: STRINGS.en.rejectTitle })).toBeInTheDocument();
    expect(await violations()).toEqual([]);
  });
});
