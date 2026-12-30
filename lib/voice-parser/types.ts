export const ENTRY_TYPES = [
  "task",
  "reminder",
  "note",
  "event",
  "unknown",
] as const;

export type EntryType = (typeof ENTRY_TYPES)[number];

export type ParseVoiceInput = {
  /** Spoken or typed words to parse. */
  transcript?: string;
  /** BCP 47 locale. English locales are supported in this version. */
  locale?: string;
  /** Instant used to resolve words such as "tomorrow". Defaults to now. */
  now?: Date | string;
  /** IANA time zone used for dates and times. Defaults to the runtime zone. */
  timeZone?: string;
};

export type ParsedFields = {
  title: string | null;
  body: string | null;
  /** Calendar day as YYYY-MM-DD when a day was spoken. */
  dueDate: string | null;
  /** Resolved instant with offset, for example 2026-12-31T19:00:00+05:00. */
  dueAt: string | null;
  startAt: string | null;
  place: string | null;
  phones: string[];
};

export type ParseVoiceResult = {
  raw: string;
  text: string;
  type: EntryType;
  fields: ParsedFields;
  confidence: number;
  missing: string[];
  uncertain: string[];
  followUp: string | null;
  locale: string;
  timeZone: string;
};

export type VoiceParseErrorCode =
  | "UNSUPPORTED_LOCALE"
  | "INVALID_TIMEZONE"
  | "INVALID_NOW";

export class VoiceParseError extends Error {
  readonly code: VoiceParseErrorCode;

  constructor(code: VoiceParseErrorCode, message: string) {
    super(message);
    this.name = "VoiceParseError";
    this.code = code;
  }
}
