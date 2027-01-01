import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { parseInterviewStart } from "../domain/interviews";
import type { Applicant, Interview } from "../domain/schemas";
import { generateApplicants } from "../domain/seed";
import { DEMO_TODAY } from "../lib/demo";
import { STRINGS, INTERVIEW_STRINGS as t18n } from "../lib/i18n";
import {
  KEYS,
  openBoard,
  parseBoardBackup,
  readBoard,
  serializeBoardBackup,
  writeBoard,
} from "../lib/storage";

const t = t18n.en;
const now = new Date(2027, 0, 4, 9, 0);
const base = generateApplicants({ referenceDate: DEMO_TODAY })
  .filter((row) => row.stage === "applied")
  .slice(0, 3)
  .map((row, index) => ({ ...row, name: ["Anna Test", "Ben Test", "Clara Test"][index]! }));
const [anna, ben, clara] = base as [Applicant, Applicant, Applicant];

function interview(id: string, date: string, time: string, durationMinutes = 60): Interview {
  const start = parseInterviewStart(date, time);
  if (!start) throw new Error("bad fixture");
  return { id, startsAt: start.toISOString(), durationMinutes, note: "" };
}

function panel() {
  return screen
    .getByText(/^(Upcoming interviews|Anstehende Vorstellungsgespräche)/)
    .closest("details")!;
}

async function open(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: STRINGS.en.viewProfile(name) }));
  return within(screen.getByRole("dialog", { name }));
}

function fill(drawer: ReturnType<typeof within>, date: string, time: string, duration = "60") {
  fireEvent.change(drawer.getByLabelText(t.date), { target: { value: date } });
  fireEvent.change(drawer.getByLabelText(t.time), { target: { value: time } });
  fireEvent.change(drawer.getByLabelText(t.duration), { target: { value: duration } });
}

describe("interviews (APP-38)", () => {
  it("adds, edits, reloads and cancels an interview without changing the stage", async () => {
    const user = userEvent.setup();
    render(<App now={now} initialApplicants={base} />);
    let drawer = await open(anna.name);
    await user.click(drawer.getByRole("button", { name: t.add }));
    fill(drawer, "2027-01-05", "10:00", "45");
    await user.type(drawer.getByLabelText(t.note), "Room 2");
    await user.click(drawer.getByRole("button", { name: t.save }));
    let saved = readBoard(() => [])[0]!;
    expect(saved.stage).toBe("applied");
    expect(saved.history).toEqual(anna.history);
    expect(saved.interviews).toEqual([
      { ...interview("interview-1", "2027-01-05", "10:00", 45), note: "Room 2" },
    ]);

    cleanup();
    render(<App now={now} />);
    await user.click(within(panel()).getByRole("button", { name: /Anna Test/ }));
    drawer = within(screen.getByRole("dialog", { name: anna.name }));
    expect(drawer.getByText("Room 2")).toBeInTheDocument();
    await user.click(drawer.getByRole("button", { name: /^Edit interview/ }));
    expect(drawer.getByLabelText(t.date)).toHaveValue("2027-01-05");
    fill(drawer, "2027-01-06", "14:30", "30");
    await user.click(drawer.getByRole("button", { name: t.save }));
    saved = readBoard(() => [])[0]!;
    expect(saved.interviews[0]).toEqual({
      ...interview("interview-1", "2027-01-06", "14:30", 30),
      note: "Room 2",
    });

    await user.click(drawer.getByRole("button", { name: /^Cancel interview/ }));
    expect(readBoard(() => [])[0]!.interviews).toEqual([]);
    expect(within(panel()).getByText(t.noUpcoming)).toBeInTheDocument();
  });

  it("rejects empty or invalid dates, times and durations", async () => {
    const user = userEvent.setup();
    render(<App now={now} initialApplicants={base} />);
    const drawer = await open(anna.name);
    await user.click(drawer.getByRole("button", { name: t.add }));
    fill(drawer, "", "", "0");
    await user.click(drawer.getByRole("button", { name: t.save }));
    expect(drawer.getByText(t.invalidDate)).toBeInTheDocument();
    expect(drawer.getByText(t.invalidTime)).toBeInTheDocument();
    expect(drawer.getByText(t.invalidDuration)).toBeInTheDocument();
    expect(within(panel()).queryAllByRole("button")).toHaveLength(0);
    expect(parseInterviewStart("2027-02-29", "10:00")).toBeNull();
    expect(parseInterviewStart("2027-02-28", "24:00")).toBeNull();
    expect(parseInterviewStart("not a date", "10:00")).toBeNull();
    expect(parseInterviewStart("2028-02-29", "10:00")).not.toBeNull();
  });

  it("lists future interviews in time order with localized dates", () => {
    const people = [
      {
        ...anna,
        interviews: [
          interview("a", "2027-01-08", "10:00"),
          interview("past", "2027-01-03", "10:00"),
        ],
      },
      { ...ben, interviews: [interview("b", "2027-01-05", "11:00")] },
      { ...clara, interviews: [interview("c", "2027-01-05", "09:00")] },
    ];
    const view = render(<App now={now} initialApplicants={people} />);
    const names = within(panel())
      .getAllByRole("button")
      .map((b) => b.querySelector("strong")?.textContent);
    expect(names).toEqual([clara.name, ben.name, anna.name]);
    expect(within(panel()).getAllByRole("button")[0]).toHaveTextContent(
      STRINGS.en.roleLabel[clara.roleId],
    );
    expect(within(panel()).getAllByRole("button")[0]).toHaveTextContent("Tue, 5 Jan 2027, 09:00");
    view.unmount();
    localStorage.setItem(KEYS.locale, JSON.stringify("de"));
    render(<App now={now} initialApplicants={people} />);
    expect(within(panel()).getAllByRole("button")[0]).toHaveTextContent("2027");
    expect(within(panel()).getAllByRole("button")[0]).toHaveTextContent("Di., 5. Jan. 2027, 09:00");
  });

  it("warns about overlapping interviews with other applicants and still allows saving", async () => {
    const user = userEvent.setup();
    const people = [{ ...anna, interviews: [interview("a", "2027-01-05", "10:00", 60)] }, ben];
    render(<App now={now} initialApplicants={people} />);
    const drawer = await open(ben.name);
    await user.click(drawer.getByRole("button", { name: t.add }));
    fill(drawer, "2027-01-05", "11:00");
    expect(drawer.queryByText(t.warning)).not.toBeInTheDocument();
    fill(drawer, "2027-01-05", "10:30");
    expect(drawer.getByText(t.warning)).toBeInTheDocument();
    await user.click(drawer.getByRole("button", { name: t.saveAnyway }));
    expect(readBoard(() => [])[1]!.interviews).toHaveLength(1);
  });

  it.each(["hired", "rejected"] as const)(
    "keeps interviews in drawer history when the applicant is %s",
    async (stage) => {
      const user = userEvent.setup();
      writeBoard([
        {
          ...anna,
          interviews: [
            interview("a", "2027-01-05", "10:00", 60),
            interview("b", "2027-01-02", "10:00"),
          ],
        },
      ]);
      render(<App now={now} />);
      await user.selectOptions(
        screen.getByRole("combobox", { name: STRINGS.en.moveTo(anna.name) }),
        stage,
      );
      if (stage === "rejected") {
        await user.type(screen.getByLabelText(STRINGS.en.rejectReasonLabel), "Not a match.");
        await user.click(screen.getByRole("button", { name: STRINGS.en.rejectConfirm }));
      }
      expect(readBoard(() => [])[0]!.stage).toBe(stage);
      expect(within(panel()).getByText(t.noUpcoming)).toBeInTheDocument();
      const drawer = await open(anna.name);
      const history = drawer.getByRole("heading", { name: t.history })
        .nextElementSibling as HTMLElement;
      expect(within(history).getAllByRole("listitem")).toHaveLength(2);
      expect(drawer.getAllByRole("button", { name: /^Cancel interview/ })).toHaveLength(2);
      expect(readBoard(() => [])[0]!.interviews).toHaveLength(2);
    },
  );

  it("loads old saved boards as empty interview lists and round-trips backups", async () => {
    const legacy = base.map(({ interviews: _interviews, ...rest }) => {
      void _interviews;
      return rest;
    });
    localStorage.setItem(KEYS.board, JSON.stringify(legacy));
    expect(openBoard(() => []).applicants.map((a) => a.interviews)).toEqual([[], [], []]);
    const oldBackup = JSON.stringify({
      app: "applicant-pipeline",
      version: 1,
      exportedAt: now.toISOString(),
      applicants: legacy,
    });
    for (const raw of [
      oldBackup,
      JSON.stringify(legacy),
      JSON.stringify({ version: 0, applicants: legacy }),
    ]) {
      const parsed = parseBoardBackup(raw);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(parsed.applicants.every((a) => a.interviews.length === 0)).toBe(true);
    }

    const people = [
      { ...anna, interviews: [{ ...interview("a", "2027-01-05", "10:00"), note: "Video call" }] },
      ben,
    ];
    const backup = serializeBoardBackup(people, now);
    expect(JSON.parse(backup).applicants[0].interviews).toHaveLength(1);

    const user = userEvent.setup();
    render(<App now={now} />);
    async function importFile(raw: string) {
      const file = new File([raw], "board.json", { type: "application/json" });
      fireEvent.change(screen.getByLabelText(STRINGS.en.importBoard), {
        target: { files: [file] },
      });
      const dialog = await screen.findByRole("dialog", { name: STRINGS.en.importTitle });
      await user.click(within(dialog).getByRole("button", { name: STRINGS.en.importConfirm }));
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: STRINGS.en.importTitle }),
        ).not.toBeInTheDocument(),
      );
    }
    await importFile(backup);
    expect(readBoard(() => [])).toEqual(people);
    expect(within(panel()).getByRole("button", { name: /Anna Test/ })).toBeInTheDocument();
    await importFile(oldBackup);
    expect(readBoard(() => []).every((a) => a.interviews.length === 0)).toBe(true);
    expect(within(panel()).getByText(t.noUpcoming)).toBeInTheDocument();
  });
});
