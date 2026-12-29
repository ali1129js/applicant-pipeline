import { daysInStage } from "../domain/moves";
import { ROLE_IDS, type Applicant, type RoleId, type Stage } from "../domain/schemas";
import { applicantsInStage } from "../domain/moves";
import { DEMO_TODAY } from "./demo";

export const SORTS = ["name", "rating", "days", "applied", "applied-oldest"] as const;
export type SortKey = (typeof SORTS)[number];

export type WaitingFilter = 7 | 14 | "all";

const ACTIVE_STAGES: readonly Stage[] = ["applied", "screening", "interview", "offer"];

/** Only the exact URL values "7" and "14" enable the waiting filter. */
export function parseWaiting(raw: string | null): WaitingFilter {
  if (raw === "7") return 7;
  if (raw === "14") return 14;
  return "all";
}

export interface BoardFilters {
  query: string;
  roleId: RoleId | "all";
  rating: 1 | 2 | 3 | 4 | 5 | "all";
  waiting: WaitingFilter;
  sort: SortKey;
}

export const DEFAULT_FILTERS: BoardFilters = {
  query: "",
  roleId: "all",
  rating: "all",
  waiting: "all",
  sort: "name",
};

export function parseFilters(search: string): BoardFilters {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const query = params.get("q")?.trim() ?? "";
  const roleRaw = params.get("role");
  const roleId: BoardFilters["roleId"] =
    roleRaw && (ROLE_IDS as readonly string[]).includes(roleRaw) ? (roleRaw as RoleId) : "all";
  const ratingRaw = Number(params.get("rating"));
  const rating: BoardFilters["rating"] =
    ratingRaw === 1 || ratingRaw === 2 || ratingRaw === 3 || ratingRaw === 4 || ratingRaw === 5
      ? ratingRaw
      : "all";
  const sortRaw = params.get("sort");
  const sort: SortKey = (SORTS as readonly string[]).includes(sortRaw ?? "")
    ? (sortRaw as SortKey)
    : "name";
  const waiting = parseWaiting(params.get("waiting"));
  return { query, roleId, rating, waiting, sort };
}

export function serializeFilters(filters: BoardFilters): string {
  const params = new URLSearchParams();
  const query = filters.query.trim();
  if (query) params.set("q", query);
  if (filters.roleId !== "all") params.set("role", filters.roleId);
  if (filters.rating !== "all") params.set("rating", String(filters.rating));
  if (filters.waiting !== "all") params.set("waiting", String(filters.waiting));
  if (filters.sort !== "name") params.set("sort", filters.sort);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Number of toolbar controls that differ from the defaults (search, role, rating, waiting, sort). */
export function activeFilterCount(filters: BoardFilters): number {
  let count = 0;
  if (filters.query.trim()) count += 1;
  if (filters.roleId !== DEFAULT_FILTERS.roleId) count += 1;
  if (filters.rating !== DEFAULT_FILTERS.rating) count += 1;
  if (filters.waiting !== DEFAULT_FILTERS.waiting) count += 1;
  if (filters.sort !== DEFAULT_FILTERS.sort) count += 1;
  return count;
}

/** Fresh copy of the default filters, so callers cannot mutate the shared constant. */
export function clearFilters(): BoardFilters {
  return { ...DEFAULT_FILTERS };
}

export function matchesFilters(
  applicant: Applicant,
  filters: BoardFilters,
  now: Date = DEMO_TODAY,
): boolean {
  const query = filters.query.trim().toLowerCase();
  // APP-34: literal match in the name, the email or any single note.
  if (
    query &&
    ![applicant.name, applicant.email, ...applicant.notes.map((note) => note.body)].some((field) =>
      field.toLowerCase().includes(query),
    )
  )
    return false;
  if (filters.roleId !== "all" && applicant.roleId !== filters.roleId) return false;
  if (filters.rating !== "all" && applicant.rating !== filters.rating) return false;
  if (
    filters.waiting !== "all" &&
    (!ACTIVE_STAGES.includes(applicant.stage) || daysInStage(applicant, now) < filters.waiting)
  )
    return false;
  return true;
}

export function sortApplicants(
  applicants: readonly Applicant[],
  sort: SortKey,
  now: Date,
): Applicant[] {
  const copy = [...applicants];
  copy.sort((a, b) => {
    if (sort === "rating") return b.rating - a.rating || a.name.localeCompare(b.name);
    // APP-27: newest application first; ISO date-times sort correctly as strings.
    if (sort === "applied") {
      return b.appliedAt.localeCompare(a.appliedAt) || a.name.localeCompare(b.name);
    }
    // APP-33: oldest application first, with the same name tie-breaker.
    if (sort === "applied-oldest") {
      return a.appliedAt.localeCompare(b.appliedAt) || a.name.localeCompare(b.name);
    }
    if (sort === "days") {
      return daysInStage(b, now) - daysInStage(a, now) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });
  return copy;
}

export function visibleInStage(
  applicants: readonly Applicant[],
  stage: Stage,
  filters: BoardFilters,
  now: Date,
): Applicant[] {
  return sortApplicants(
    applicantsInStage(applicants, stage).filter((row) => matchesFilters(row, filters, now)),
    filters.sort,
    now,
  );
}
