import type { Applicant, Interview } from "./schemas";

export function parseInterviewStart(date: string, time: string): Date | null {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) || !/^[0-9]{2}:[0-9]{2}$/.test(time)) {
    return null;
  }
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59) {
    return null;
  }
  const result = new Date(0);
  result.setFullYear(year, month - 1, day);
  result.setHours(hour, minute, 0, 0);
  // Reject impossible calendar dates and local times skipped by daylight saving changes.
  if (
    Number.isNaN(result.getTime()) ||
    result.getFullYear() !== year ||
    result.getMonth() !== month - 1 ||
    result.getDate() !== day ||
    result.getHours() !== hour ||
    result.getMinutes() !== minute
  ) {
    return null;
  }
  return result;
}

export function isValidDate(date: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) return false;
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1) return false;
  const result = new Date(0);
  result.setUTCFullYear(year, month - 1, day);
  return (
    result.getUTCFullYear() === year &&
    result.getUTCMonth() === month - 1 &&
    result.getUTCDate() === day
  );
}

export interface InterviewEntry {
  applicant: Applicant;
  interview: Interview;
  start: Date;
}

export function isClosedApplicant(applicant: Applicant): boolean {
  return applicant.stage === "hired" || applicant.stage === "rejected";
}

export function interviewStart(interview: Interview): Date {
  return new Date(interview.startsAt);
}

export function compareInterviews(a: Interview, b: Interview): number {
  return Date.parse(a.startsAt) - Date.parse(b.startsAt);
}

export function upcomingInterviews(applicants: readonly Applicant[], now: Date): InterviewEntry[] {
  return applicants
    .flatMap((applicant) =>
      isClosedApplicant(applicant)
        ? []
        : (applicant.interviews ?? [])
            .map((interview) => ({ applicant, interview, start: interviewStart(interview) }))
            .filter((entry) => entry.start.getTime() > now.getTime()),
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function overlappingInterviews(
  applicants: readonly Applicant[],
  applicantId: string,
  candidate: Pick<Interview, "startsAt" | "durationMinutes">,
): InterviewEntry[] {
  const start = Date.parse(candidate.startsAt);
  const end = start + candidate.durationMinutes * 60_000;
  if (!Number.isFinite(start)) return [];
  return applicants.flatMap((applicant) => {
    if (applicant.id === applicantId || isClosedApplicant(applicant)) return [];
    return (applicant.interviews ?? [])
      .filter((interview) => {
        const otherStart = Date.parse(interview.startsAt);
        const otherEnd = otherStart + interview.durationMinutes * 60_000;
        return start < otherEnd && otherStart < end;
      })
      .map((interview) => ({ applicant, interview, start: interviewStart(interview) }));
  });
}

export function newInterviewId(applicant: Applicant): string {
  const used = new Set((applicant.interviews ?? []).map((interview) => interview.id));
  let index = 1;
  while (used.has("interview-" + String(index))) index += 1;
  return "interview-" + String(index);
}
