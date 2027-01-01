import { useId, useState, type FormEvent } from "react";
import {
  compareInterviews,
  interviewStart,
  isClosedApplicant,
  isValidDate,
  newInterviewId,
  overlappingInterviews,
  parseInterviewStart,
  upcomingInterviews,
} from "../domain/interviews";
import type { Applicant, Interview } from "../domain/schemas";
import { INTERVIEW_STRINGS, type UIStrings } from "../lib/i18n";
import type { LocaleName } from "../lib/types";

function formatInterview(date: Date, locale: LocaleName): string {
  return date.toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const pad = (value: number) => String(value).padStart(2, "0");

interface Form {
  id: string | null;
  date: string;
  time: string;
  duration: string;
  note: string;
}

export function UpcomingInterviews({
  applicants,
  now,
  locale,
  strings,
  onOpen,
}: {
  applicants: Applicant[];
  now: Date;
  locale: LocaleName;
  strings: UIStrings;
  onOpen: (id: string) => void;
}) {
  const t = INTERVIEW_STRINGS[locale];
  const entries = upcomingInterviews(applicants, now);
  return (
    <details className="upcoming-interviews" open>
      <summary>
        {t.upcoming} ({entries.length})
      </summary>
      {entries.length === 0 ? (
        <p className="note-date">{t.noUpcoming}</p>
      ) : (
        <ul>
          {entries.map(({ applicant, interview, start }) => (
            <li key={applicant.id + ":" + interview.id}>
              <button
                type="button"
                className="button upcoming-interview"
                onClick={() => onOpen(applicant.id)}
              >
                <strong>{applicant.name}</strong> <span>{strings.roleLabel[applicant.roleId]}</span>{" "}
                <time dateTime={interview.startsAt}>{formatInterview(start, locale)}</time>
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function ApplicantInterviews({
  applicant,
  applicants,
  now,
  locale,
  onChange,
}: {
  applicant: Applicant;
  applicants: Applicant[];
  now: Date;
  locale: LocaleName;
  onChange: (interviews: Interview[]) => void;
}) {
  const t = INTERVIEW_STRINGS[locale];
  const uid = useId();
  const interviews = applicant.interviews ?? [];
  const closed = isClosedApplicant(applicant);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<{ date?: string; time?: string; duration?: string }>({});

  const sorted = [...interviews].sort(compareInterviews);
  const active = closed ? [] : sorted.filter((i) => interviewStart(i).getTime() > now.getTime());
  const history = closed
    ? sorted
    : sorted.filter((i) => interviewStart(i).getTime() <= now.getTime());

  const candidateStart = form ? parseInterviewStart(form.date, form.time) : null;
  const durationValid =
    form !== null &&
    /^[0-9]+$/.test(form.duration) &&
    Number(form.duration) >= 1 &&
    Number(form.duration) <= 1440;
  const overlaps =
    form && candidateStart && durationValid
      ? overlappingInterviews(applicants, applicant.id, {
          startsAt: candidateStart.toISOString(),
          durationMinutes: Number(form.duration),
        })
      : [];

  function begin(interview?: Interview) {
    setErrors({});
    if (!interview) {
      setForm({ id: null, date: "", time: "", duration: "60", note: "" });
      return;
    }
    const start = interviewStart(interview);
    setForm({
      id: interview.id,
      date:
        String(start.getFullYear()) + "-" + pad(start.getMonth() + 1) + "-" + pad(start.getDate()),
      time: pad(start.getHours()) + ":" + pad(start.getMinutes()),
      duration: String(interview.durationMinutes),
      note: interview.note,
    });
  }

  function change(field: "date" | "time" | "duration" | "note", value: string) {
    setForm((current) => (current ? { ...current, [field]: value } : current));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || closed) return;
    const nextErrors: { date?: string; time?: string; duration?: string } = {};
    const data = new FormData(event.currentTarget);
    const date = String(data.get("date") ?? "");
    const time = String(data.get("time") ?? "");
    if (!isValidDate(date) || date !== form.date) nextErrors.date = t.invalidDate;
    if (time === "" || time !== form.time || !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
      nextErrors.time = t.invalidTime;
    } else if (isValidDate(date) && !parseInterviewStart(date, time)) {
      nextErrors.time = t.invalidTime;
    }
    if (!durationValid) nextErrors.duration = t.invalidDuration;
    const start = parseInterviewStart(date, time);
    if (Object.keys(nextErrors).length > 0 || !start) {
      setErrors(nextErrors);
      return;
    }
    const saved: Interview = {
      id: form.id ?? newInterviewId(applicant),
      startsAt: start.toISOString(),
      durationMinutes: Number(form.duration),
      note: form.note.trim(),
    };
    onChange(
      form.id === null
        ? [...interviews, saved]
        : interviews.map((interview) => (interview.id === form.id ? saved : interview)),
    );
    setForm(null);
    setErrors({});
  }

  function cancel(id: string) {
    onChange(interviews.filter((interview) => interview.id !== id));
    if (form?.id === id) {
      setForm(null);
      setErrors({});
    }
  }

  function list(items: Interview[]) {
    return (
      <ul className="note-list">
        {items.map((interview) => {
          const start = interviewStart(interview);
          const label = formatInterview(start, locale);
          return (
            <li key={interview.id}>
              <time dateTime={interview.startsAt}>{label}</time>{" "}
              <span className="note-date">
                · {interview.durationMinutes} {t.minutes}
              </span>
              {interview.note && <p className="interview-note">{interview.note}</p>}
              <div className="interview-actions">
                {!closed && (
                  <button
                    type="button"
                    className="button"
                    aria-label={t.edit + ": " + label}
                    onClick={() => begin(interview)}
                  >
                    {t.edit}
                  </button>
                )}
                <button
                  type="button"
                  className="button"
                  aria-label={t.cancel + ": " + label}
                  onClick={() => cancel(interview.id)}
                >
                  {t.cancel}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  const fields = [
    { name: "date", type: "date", label: t.date, error: errors.date },
    { name: "time", type: "time", label: t.time, error: errors.time },
    { name: "duration", type: "number", label: t.duration, error: errors.duration },
  ] as const;

  return (
    <section aria-labelledby={uid + "-heading"}>
      <h3 id={uid + "-heading"}>{t.heading}</h3>
      {closed && <p className="note-date">{t.closed}</p>}
      {interviews.length === 0 && <p className="note-date">{t.none}</p>}
      {active.length > 0 && list(active)}
      {history.length > 0 && (
        <>
          <h4>{t.history}</h4>
          {list(history)}
        </>
      )}
      {!closed && !form && (
        <button type="button" className="button interview-add" onClick={() => begin()}>
          {t.add}
        </button>
      )}
      {!closed && form && (
        <form className="interview-form" noValidate onSubmit={submit}>
          <p className="note-date">{t.localTime}</p>
          {fields.map((field) => (
            <div className="interview-field" key={field.name}>
              <label htmlFor={uid + "-" + field.name}>{field.label}</label>
              <input
                id={uid + "-" + field.name}
                name={field.name}
                type={field.type}
                required
                min={
                  field.name === "duration" ? 1 : field.name === "date" ? "1000-01-01" : undefined
                }
                max={
                  field.name === "duration"
                    ? 1440
                    : field.name === "date"
                      ? "9999-12-31"
                      : undefined
                }
                step={field.name === "duration" ? 1 : undefined}
                value={form[field.name]}
                aria-invalid={field.error ? true : undefined}
                aria-describedby={field.error ? uid + "-" + field.name + "-error" : undefined}
                onChange={(event) => change(field.name, event.target.value)}
              />
              {field.error && (
                <p className="interview-error" id={uid + "-" + field.name + "-error"} role="alert">
                  {field.error}
                </p>
              )}
            </div>
          ))}
          <div className="interview-field">
            <label htmlFor={uid + "-note"}>{t.note}</label>
            <input
              id={uid + "-note"}
              name="note"
              type="text"
              value={form.note}
              onChange={(event) => change("note", event.target.value)}
            />
          </div>
          <div aria-live="polite">
            {overlaps.length > 0 && (
              <div className="move-alert interview-warning">
                <p>{t.warning}</p>
                <ul>
                  {overlaps.map(({ applicant: other, interview, start }) => (
                    <li key={other.id + ":" + interview.id}>
                      {other.name}: {formatInterview(start, locale)} · {interview.durationMinutes}{" "}
                      {t.minutes}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="interview-actions">
            <button type="submit" className="button">
              {overlaps.length > 0 ? t.saveAnyway : t.save}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                setForm(null);
                setErrors({});
              }}
            >
              {t.discard}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
