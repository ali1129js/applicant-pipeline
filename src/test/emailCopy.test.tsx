import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailDrawer } from "../components/DetailDrawer";
import type { Applicant } from "../domain/schemas";
import { STRINGS } from "../lib/i18n";

const applicant: Applicant = {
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

function renderDrawer(locale: "en" | "de") {
  return render(
    <DetailDrawer
      applicant={applicant}
      locale={locale}
      strings={STRINGS[locale]}
      onClose={() => {}}
      onAddNote={() => {}}
      onDeleteNote={() => {}}
      onSetRating={() => {}}
    />,
  );
}

function stubClipboard(writeText: ReturnType<typeof vi.fn> | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("drawer email mailto link and copy (APP-29)", () => {
  it("renders the email as a mailto: link followed by the copy button (EN)", () => {
    renderDrawer("en");
    const profile = screen.getByRole("region", { name: STRINGS.en.profileHeading });
    const link = within(profile).getByRole("link", { name: "maya@example.com" });
    expect(link).toHaveAttribute("href", "mailto:maya@example.com");
    const button = within(profile).getByRole("button", { name: "Copy email of Maya Lin" });
    expect(button).toHaveTextContent("Copy");
    expect(link.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("copies the email and announces Copied politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    const user = userEvent.setup();
    // user-event may install its own clipboard stub; set ours after setup.
    stubClipboard(writeText);
    renderDrawer("en");
    expect(screen.queryByTestId("email-copy-status")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Copy email of Maya Lin" }));
    const status = await screen.findByTestId("email-copy-status");
    expect(status).toHaveAttribute("role", "status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Copied");
    expect(writeText).toHaveBeenCalledWith("maya@example.com");
  });

  it("works in German with a translated accessible name and Kopiert", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    stubClipboard(writeText);
    renderDrawer("de");
    const link = screen.getByRole("link", { name: "maya@example.com" });
    expect(link).toHaveAttribute("href", "mailto:maya@example.com");
    const button = screen.getByRole("button", { name: "E-Mail von Maya Lin kopieren" });
    expect(button).toHaveTextContent("Kopieren");
    await user.click(button);
    await waitFor(() =>
      expect(screen.getByTestId("email-copy-status")).toHaveTextContent("Kopiert"),
    );
    expect(writeText).toHaveBeenCalledWith("maya@example.com");
  });

  it("reports politely when the clipboard is unavailable", async () => {
    const user = userEvent.setup();
    stubClipboard(undefined);
    renderDrawer("en");
    await user.click(screen.getByRole("button", { name: "Copy email of Maya Lin" }));
    await waitFor(() =>
      expect(screen.getByTestId("email-copy-status")).toHaveTextContent(
        "Could not copy the email.",
      ),
    );
  });
});
