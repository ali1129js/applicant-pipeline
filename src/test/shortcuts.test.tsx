import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { isTypingTarget, resolveShortcut, SHORTCUTS } from "../lib/shortcuts";

describe("shortcuts helpers", () => {
  it("detects typing targets accurately", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    const button = document.createElement("button");

    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(textarea)).toBe(true);
    expect(isTypingTarget(select)).toBe(true);
    expect(isTypingTarget(editable)).toBe(true);
    expect(isTypingTarget(button)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  it("resolves / and ? outside typing targets and ignores modifiers", () => {
    const div = document.createElement("div");
    const input = document.createElement("input");
    expect(resolveShortcut({ key: "/", target: div })).toBe("focus-search");
    expect(resolveShortcut({ key: "?", target: div })).toBe("open-help");
    expect(resolveShortcut({ key: "?", target: input })).toBeNull();
    expect(resolveShortcut({ key: "/", ctrlKey: true, target: div })).toBeNull();
    expect(resolveShortcut({ key: "a", target: div })).toBeNull();
    expect(SHORTCUTS.map((s) => s.key)).toEqual(["/", "?", "Escape"]);
  });
});

describe("ShortcutsDialog UI", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("opens on ?, closes on Escape, and returns focus to opener", () => {
    render(<App />);
    const btn = screen.getByRole("button", { name: /shortcuts|tastenkürzel/i });
    btn.focus();
    fireEvent.keyDown(document, { key: "?" });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("/")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(btn);
  });

  it("focuses search on / and does not open dialog when typing ? in search", () => {
    render(<App />);
    const search = screen.getByRole("searchbox");
    fireEvent.keyDown(document, { key: "/" });
    expect(document.activeElement).toBe(search);

    fireEvent.keyDown(search, { key: "?" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
