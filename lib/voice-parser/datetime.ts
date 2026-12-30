export type TimeExtraction = {
  dueDate: string | null;
  dueAt: Date | null;
  hasDate: boolean;
  hasTime: boolean;
  ambiguousHour: number | null;
  spans: Array<{ start: number; end: number }>;
};

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
};

export function assertTimeZone(timeZone: string): void {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
  } catch {
    throw new Error(`Unknown time zone: ${timeZone}`);
  }
}

function partsInZone(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const bag = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const weekdayName = (bag.weekday ?? "Sun").slice(0, 3).toLowerCase();
  const weekdayIndex = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(
    weekdayName,
  );

  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: weekdayIndex,
  };
}

function offsetMs(date: Date, timeZone: string): number {
  const parts = partsInZone(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - date.getTime();
}

export function zonedLocalToDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstOffset = offsetMs(new Date(utcGuess), timeZone);
  let instant = utcGuess - firstOffset;
  const secondOffset = offsetMs(new Date(instant), timeZone);
  if (secondOffset !== firstOffset) {
    instant = utcGuess - secondOffset;
  }
  return new Date(instant);
}

export function toIsoWithOffset(date: Date, timeZone: string): string {
  const parts = partsInZone(date, timeZone);
  const offsetMinutes = Math.round(offsetMs(date, timeZone) / 60000);
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absolute / 60)).padStart(2, "0");
  const offsetMins = String(absolute % 60).padStart(2, "0");
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:00${sign}${offsetHours}:${offsetMins}`;
}

export function formatDate(date: Date, timeZone: string): string {
  const parts = partsInZone(date, timeZone);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function addCalendarDays(
  parts: ZonedParts,
  days: number,
  timeZone: string,
): ZonedParts {
  const noon = zonedLocalToDate(
    parts.year,
    parts.month,
    parts.day,
    12,
    0,
    timeZone,
  );
  const shifted = new Date(noon.getTime() + days * 24 * 60 * 60 * 1000);
  return partsInZone(shifted, timeZone);
}

function meridiemFromContext(
  text: string,
  explicit: string | undefined,
): "am" | "pm" | null {
  if (explicit) {
    return explicit.toLowerCase().startsWith("p") ? "pm" : "am";
  }
  if (/\b(tonight|this evening|evening|afternoon|p\.?m\.?)\b/i.test(text)) {
    return "pm";
  }
  if (/\b(this morning|morning|a\.?m\.?)\b/i.test(text)) {
    return "am";
  }
  return null;
}

function applyMeridiem(hour: number, meridiem: "am" | "pm" | null): number {
  if (hour > 12) return hour;
  if (meridiem === "am") return hour === 12 ? 0 : hour;
  if (meridiem === "pm") return hour === 12 ? 12 : hour + 12;
  return hour;
}

export function extractTime(
  text: string,
  now: Date,
  timeZone: string,
): TimeExtraction {
  const spans: Array<{ start: number; end: number }> = [];
  const nowParts = partsInZone(now, timeZone);
  let dayParts: ZonedParts | null = null;
  let relativeInstant: Date | null = null;
  let hour: number | null = null;
  let minute = 0;
  let ambiguousHour: number | null = null;
  let sawClock = false;

  const relative = text.match(
    /\bin\s+(\d+|a|an)\s+(minutes?|hours?)\b/i,
  );
  if (relative && relative.index !== undefined) {
    const amountToken = relative[1].toLowerCase();
    const amount = amountToken === "a" || amountToken === "an" ? 1 : Number(amountToken);
    const unit = relative[2].toLowerCase();
    const deltaMs = unit.startsWith("hour")
      ? amount * 60 * 60 * 1000
      : amount * 60 * 1000;
    relativeInstant = new Date(now.getTime() + deltaMs);
    spans.push({
      start: relative.index,
      end: relative.index + relative[0].length,
    });
  }

  const dayMatch = text.match(
    /\b(today|tomorrow|tonight|this morning|this afternoon|this evening)\b/i,
  );
  if (dayMatch && dayMatch.index !== undefined) {
    const token = dayMatch[1].toLowerCase();
    dayParts =
      token === "tomorrow"
        ? addCalendarDays(nowParts, 1, timeZone)
        : nowParts;
    spans.push({
      start: dayMatch.index,
      end: dayMatch.index + dayMatch[0].length,
    });
  }

  const weekdayMatch = text.match(
    /\b(?:(next|this)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
  );
  if (weekdayMatch && weekdayMatch.index !== undefined && !dayParts) {
    const modifier = weekdayMatch[1]?.toLowerCase();
    const target = WEEKDAYS.indexOf(
      weekdayMatch[2].toLowerCase() as (typeof WEEKDAYS)[number],
    );
    let delta = (target - nowParts.weekday + 7) % 7;
    if (modifier === "next" && delta === 0) delta = 7;
    if (modifier !== "next" && modifier !== "this" && delta === 0) {
      // Same weekday with no time yet: keep today and decide later.
      delta = 0;
    }
    dayParts = addCalendarDays(nowParts, delta, timeZone);
    spans.push({
      start: weekdayMatch.index,
      end: weekdayMatch.index + weekdayMatch[0].length,
    });
  }

  const noonMatch = text.match(/\b(?:at\s+)?(noon|midnight)\b/i);
  if (noonMatch && noonMatch.index !== undefined) {
    hour = noonMatch[1].toLowerCase() === "noon" ? 12 : 0;
    sawClock = true;
    spans.push({
      start: noonMatch.index,
      end: noonMatch.index + noonMatch[0].length,
    });
  }

  const explicitAt = text.match(
    /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i,
  );
  const withMeridiem = text.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i,
  );
  const withMinutes = text.match(/\b(\d{1,2}):(\d{2})\b/);

  const chosen = explicitAt ?? withMeridiem ?? withMinutes;
  if (!sawClock && chosen && chosen.index !== undefined) {
    const spokenHour = Number(chosen[1]);
    const spokenMinute = chosen[2] ? Number(chosen[2]) : 0;
    const meridiemToken = chosen[3];
    if (spokenHour >= 0 && spokenHour <= 23 && spokenMinute <= 59) {
      const meridiem = meridiemFromContext(text, meridiemToken);
      minute = spokenMinute;
      sawClock = true;
      if (spokenHour <= 12 && !meridiem && spokenHour !== 0) {
        ambiguousHour = spokenHour === 0 ? 12 : spokenHour;
        hour = spokenHour;
      } else {
        hour = applyMeridiem(spokenHour, meridiem);
      }
      spans.push({
        start: chosen.index,
        end: chosen.index + chosen[0].length,
      });
    }
  }

  if (relativeInstant) {
    return {
      dueDate: formatDate(relativeInstant, timeZone),
      dueAt: relativeInstant,
      hasDate: true,
      hasTime: true,
      ambiguousHour: null,
      spans,
    };
  }

  if (!dayParts && !sawClock) {
    return {
      dueDate: null,
      dueAt: null,
      hasDate: false,
      hasTime: false,
      ambiguousHour: null,
      spans,
    };
  }

  if (sawClock && ambiguousHour === null && hour !== null) {
    let resolvedDay = dayParts ?? nowParts;
    let instant = zonedLocalToDate(
      resolvedDay.year,
      resolvedDay.month,
      resolvedDay.day,
      hour,
      minute,
      timeZone,
    );
    if (!dayParts && instant.getTime() <= now.getTime()) {
      resolvedDay = addCalendarDays(nowParts, 1, timeZone);
      instant = zonedLocalToDate(
        resolvedDay.year,
        resolvedDay.month,
        resolvedDay.day,
        hour,
        minute,
        timeZone,
      );
    }
    if (
      dayParts &&
      weekdayMatch &&
      !weekdayMatch[1] &&
      dayParts.day === nowParts.day &&
      instant.getTime() <= now.getTime()
    ) {
      resolvedDay = addCalendarDays(nowParts, 7, timeZone);
      instant = zonedLocalToDate(
        resolvedDay.year,
        resolvedDay.month,
        resolvedDay.day,
        hour,
        minute,
        timeZone,
      );
    }
    return {
      dueDate: formatDate(instant, timeZone),
      dueAt: instant,
      hasDate: true,
      hasTime: true,
      ambiguousHour: null,
      spans,
    };
  }

  const dateOnly = dayParts ?? nowParts;
  return {
    dueDate: `${dateOnly.year}-${String(dateOnly.month).padStart(2, "0")}-${String(dateOnly.day).padStart(2, "0")}`,
    dueAt: null,
    hasDate: Boolean(dayParts) || sawClock,
    hasTime: sawClock,
    ambiguousHour,
    spans,
  };
}

export function removeSpans(
  text: string,
  spans: Array<{ start: number; end: number }>,
): string {
  if (spans.length === 0) return text;
  const ordered = [...spans].sort((a, b) => b.start - a.start);
  let next = text;
  for (const span of ordered) {
    next = `${next.slice(0, span.start)} ${next.slice(span.end)}`;
  }
  return next
    .replace(/\s+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .trim()
    .replace(/^(?:on|at|for)\s+/i, "")
    .replace(/\s+(?:on|at|for)$/i, "")
    .trim();
}
