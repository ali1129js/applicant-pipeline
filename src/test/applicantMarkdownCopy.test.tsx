import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailDrawer } from "../components/DetailDrawer";
import type { Applicant } from "../domain/schemas";
import { applicantMarkdown } from "../lib/applicantMarkdown";
import { STRINGS } from "../lib/i18n";

const applicant: Applicant = {
  interviews: [],
  id: "app-1",
  name: "Maya Lin",
  email: "maya@example.com",
  roleId: "frontend-engineer",
  stage: "rejected",
  rating: 4,
  appliedAt: "2026-10-10T09:00:00.000Z",
  stageEnteredAt: "2026-10-12T09:00:00.000Z",
  rejectionReason: "Role filled internally",
  notes: [{ id: "n1", body: "Strong portfolio", createdAt: "2026-10-11T09:00:00.000Z" }],
  history: [{ stage: "applied", enteredAt: "2026-10-10T09:00:00.000Z" }],
};

const noop = () => {};

function renderDrawer(locale: "en" | "de") {
  render(
    <DetailDrawer
      applicant={applicant}
      locale={locale}
      strings={STRINGS[locale]}
      onClose={noop}
      onAddNote={noop}
      onDeleteNote={noop}
      onSetRating={noop}
    />,
  );
}

function stubClipboard(writeText: ReturnType<typeof vi.fn> | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

const mdStatus = () => screen.getByTestId("applicant-md-copy-status");

describe("APP-31 Copy as Markdown in the drawer header", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("sits next to Download .md (EN)", () => {
    renderDrawer("en");
    const download = screen.getByRole("button", { name: "Download .md" });
    const btn = screen.getByRole("button", { name: "Copy as Markdown" });
    expect(download.nextElementSibling).toBe(btn);
  });

  it("copies exactly the Markdown that Download .md saves and announces it politely (EN)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    renderDrawer("en");
    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    await waitFor(() => expect(mdStatus()).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(applicantMarkdown(applicant, "en", STRINGS.en));
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(mdStatus()).toHaveTextContent("Applicant Markdown copied to clipboard.");
    expect(mdStatus()).toHaveAttribute("aria-live", "polite");
  });

  it("copies the German Markdown and labels the button in German", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    renderDrawer("de");
    fireEvent.click(screen.getByRole("button", { name: "Als Markdown kopieren" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Kopiert" })).toBeInTheDocument(),
    );
    expect(writeText).toHaveBeenCalledWith(applicantMarkdown(applicant, "de", STRINGS.de));
    expect(mdStatus()).toHaveTextContent("Bewerbung als Markdown in die Zwischenablage kopiert.");
  });

  it("shows Copied for 2 seconds and then returns to Copy as Markdown", async () => {
    vi.useFakeTimers();
    stubClipboard(vi.fn().mockResolvedValue(undefined));
    renderDrawer("en");
    const btn = screen.getByRole("button", { name: "Copy as Markdown" });
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(btn.textContent).toBe("Copied");
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(btn.textContent).toBe("Copied");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(btn.textContent).toBe("Copy as Markdown");
    expect(screen.queryByTestId("applicant-md-copy-status")).toBeNull();
  });

  it("announces a failure politely when the clipboard refuses", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    renderDrawer("en");
    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    await waitFor(() =>
      expect(mdStatus()).toHaveTextContent("Could not copy the applicant Markdown."),
    );
    expect(screen.getByRole("button", { name: "Copy as Markdown" })).toBeInTheDocument();
  });

  it("announces a failure when the clipboard is unavailable", async () => {
    stubClipboard(undefined);
    renderDrawer("de");
    fireEvent.click(screen.getByRole("button", { name: "Als Markdown kopieren" }));
    await waitFor(() =>
      expect(mdStatus()).toHaveTextContent("Bewerbung konnte nicht als Markdown kopiert werden."),
    );
  });

  it("keeps the plain Copy announcement working", async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined));
    renderDrawer("en");
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Applicant copied to clipboard."),
    );
  });
});
