import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailDrawer } from "../components/DetailDrawer";
import type { Applicant } from "../domain/schemas";
import { formatApplicantPlainText } from "../lib/applicantText";
import { STRINGS } from "../lib/i18n";

const baseApplicant: Applicant = {
  interviews: [],
  id: "app-1",
  name: "Maya Lin",
  email: "maya@example.com",
  roleId: "frontend-engineer",
  stage: "interview",
  rating: 4,
  appliedAt: "2026-10-10T09:00:00.000Z",
  stageEnteredAt: "2026-10-12T09:00:00.000Z",
  notes: [],
  history: [{ stage: "applied", enteredAt: "2026-10-10T09:00:00.000Z" }],
};

describe("formatApplicantPlainText", () => {
  it("formats required fields in EN and omits empty optional sections", () => {
    const text = formatApplicantPlainText(baseApplicant, "en", STRINGS.en);
    expect(text).toContain("Maya Lin");
    expect(text).toContain("Email: maya@example.com");
    expect(text).toContain("Role: Frontend Engineer");
    expect(text).toContain("Stage: Interview");
    expect(text).toContain("Rating 4 of 5");
    expect(text).not.toContain("Notes:");
    expect(text).not.toContain("Rejection reason:");
  });

  it("includes notes and rejection reason in DE when present", () => {
    const rejected: Applicant = {
      ...baseApplicant,
      stage: "rejected",
      rejectionReason: "Role filled internally",
      notes: [
        {
          id: "n-1",
          body: "Strong TypeScript portfolio",
          createdAt: "2026-10-11T10:00:00.000Z",
        },
      ],
    };
    const text = formatApplicantPlainText(rejected, "de", STRINGS.de);
    expect(text).toContain("E-Mail: maya@example.com");
    expect(text).toContain("Stufe: Abgelehnt");
    expect(text).toContain("Ablehnungsgrund: Role filled internally");
    expect(text).toContain("Notizen:");
    expect(text).toContain("- Strong TypeScript portfolio");
  });
});

describe("DetailDrawer copy button", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copies plain text and announces polite status", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(
      <DetailDrawer
        applicant={baseApplicant}
        locale="en"
        strings={STRINGS.en}
        onClose={vi.fn()}
        onAddNote={vi.fn()}
        onDeleteNote={vi.fn()}
        onSetRating={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain("Maya Lin");
    expect(screen.getByRole("status")).toHaveTextContent("Applicant copied to clipboard.");
  });

  it("announces failure gracefully when clipboard write rejects", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(
      <DetailDrawer
        applicant={baseApplicant}
        locale="de"
        strings={STRINGS.de}
        onClose={vi.fn()}
        onAddNote={vi.fn()}
        onDeleteNote={vi.fn()}
        onSetRating={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Kopieren" }));
    expect(screen.getByRole("status")).toHaveTextContent("Bewerbung konnte nicht kopiert werden.");
  });
});
