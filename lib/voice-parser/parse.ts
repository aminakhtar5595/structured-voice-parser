import { classifyEntry } from "./classify";
import {
  assertTimeZone,
  extractTime,
  toIsoWithOffset,
} from "./datetime";
import { extractFields } from "./extract";
import { isSupportedLocale, normalizeTranscript } from "./normalize";
import {
  type ParseVoiceInput,
  type ParseVoiceResult,
  VoiceParseError,
} from "./types";

function resolveNow(now: Date | string | undefined): Date {
  if (now === undefined) return new Date();
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new VoiceParseError("INVALID_NOW", "The provided now value is not a valid date.");
  }
  return date;
}

function hourLabel(hour: number): string {
  return `${hour}:00`;
}

export function parseVoice(input: ParseVoiceInput = {}): ParseVoiceResult {
  const locale = (input.locale ?? "en").trim() || "en";
  if (!isSupportedLocale(locale)) {
    throw new VoiceParseError(
      "UNSUPPORTED_LOCALE",
      `Locale "${locale}" is not supported. Use an English locale such as "en" or "en-US".`,
    );
  }

  const timeZone =
    input.timeZone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    "UTC";
  try {
    assertTimeZone(timeZone);
  } catch {
    throw new VoiceParseError(
      "INVALID_TIMEZONE",
      `Unknown time zone: ${timeZone}`,
    );
  }

  const now = resolveNow(input.now);
  const raw = input.transcript ?? "";
  const text = normalizeTranscript(raw);

  if (!text) {
    return {
      raw,
      text: "",
      type: "unknown",
      fields: {
        title: null,
        body: null,
        dueDate: null,
        dueAt: null,
        startAt: null,
        place: null,
        phones: [],
      },
      confidence: 0.1,
      missing: [],
      uncertain: [],
      followUp: "Say a task, reminder, note, or event.",
      locale,
      timeZone,
    };
  }

  const time = extractTime(text, now, timeZone);
  const hasSchedule = Boolean(time.dueAt || time.dueDate || time.hasTime);
  const classified = classifyEntry(text, hasSchedule);
  const dueAtIso = time.dueAt ? toIsoWithOffset(time.dueAt, timeZone) : null;
  const fields = extractFields(
    classified.type,
    text,
    time,
    dueAtIso,
    classified.type === "event" ? dueAtIso : null,
  );

  const missing: string[] = [];
  const uncertain: string[] = [];
  const followUps: string[] = [];

  if (classified.type === "reminder" || classified.type === "event") {
    const timeField = classified.type === "event" ? "startAt" : "dueAt";
    if (time.ambiguousHour !== null) {
      uncertain.push(timeField);
      followUps.push(
        `Did you mean ${hourLabel(time.ambiguousHour)} AM or ${hourLabel(time.ambiguousHour)} PM?`,
      );
    } else if (!time.dueAt) {
      missing.push(timeField);
      followUps.push(
        classified.type === "event"
          ? "When does this start?"
          : "What time should I remind you?",
      );
    }
    if (!fields.title) {
      missing.push("title");
      followUps.push("What should I call this?");
    }
  }

  if (classified.type === "task") {
    if (time.ambiguousHour !== null) {
      uncertain.push("dueAt");
      followUps.push(
        `Did you mean ${hourLabel(time.ambiguousHour)} AM or ${hourLabel(time.ambiguousHour)} PM?`,
      );
    }
    if (!fields.title) {
      missing.push("title");
      followUps.push("What is the task?");
    }
  }

  let confidence = classified.confidence;
  if (uncertain.length > 0) confidence = Math.max(0.4, confidence - 0.18);
  if (missing.length > 0) confidence = Math.max(0.35, confidence - 0.12);

  return {
    raw,
    text,
    type: classified.type,
    fields,
    confidence: Number(confidence.toFixed(2)),
    missing,
    uncertain,
    followUp: followUps[0] ?? null,
    locale,
    timeZone,
  };
}
