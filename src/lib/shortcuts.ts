export type ShortcutId = "search" | "help" | "close";

export interface ShortcutItem {
  key: string;
  id: ShortcutId;
}

export const SHORTCUTS: readonly ShortcutItem[] = [
  { key: "/", id: "search" },
  { key: "?", id: "help" },
  { key: "Escape", id: "close" },
];

export type ShortcutAction = "focus-search" | "open-help" | null;

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  if (target.getAttribute("contenteditable") === "true") return true;
  return target.closest('[contenteditable="true"]') !== null;
}

export function resolveShortcut(event: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target: EventTarget | null;
}): ShortcutAction {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (isTypingTarget(event.target)) return null;
  if (event.key === "/") return "focus-search";
  if (event.key === "?") return "open-help";
  return null;
}
