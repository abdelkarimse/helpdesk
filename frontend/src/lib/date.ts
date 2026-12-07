const LOCAL_DATE_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;

/**
 * Analyse les chaînes Java LocalDateTime (e.g. "2026-12-06T12:35:13.43") as LOCAL time.
 * Never appends "Z" or feeds bare ISO strings to new Date() directly, which would
 * shift timestamps in non-UTC browsers.
 */
export function parseLocalDateTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = LOCAL_DATE_TIME_RE.exec(trimmed);
  if (match) {
    const [, y, m, d, hh, mm, ss, frac] = match;
    const ms = frac ? Number(frac.slice(0, 3).padEnd(3, "0")) : 0;
    return new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      ss ? Number(ss) : 0,
      ms
    );
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatLocalDateTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  if (!date) return "—";

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  const rtf = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });

  if (absSeconds < 60) {
    return "à l'instant";
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) {
    return rtf.format(diffDays, "day");
  }
  return formatLocalDateTime(value);
}
