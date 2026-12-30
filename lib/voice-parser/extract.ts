import { removeSpans, type TimeExtraction } from "./datetime";
import type { EntryType, ParsedFields } from "./types";

const PHONE = /\+?\d[\d\s-]{7,}\d/g;

const TITLE_PREFIXES: Record<Exclude<EntryType, "unknown" | "note">, RegExp> = {
  reminder:
    /^(?:please\s+)?(?:remind me(?:\s+to)?|set a reminder(?:\s+to)?|don't forget(?:\s+to)?|do not forget(?:\s+to)?|dont forget(?:\s+to)?)\s+/i,
  task: /^(?:please\s+)?(?:i\s+)?(?:need to|have to|must|remember to)\s+/i,
  event: /^(?:please\s+)?(?:schedule\s+)?/i,
};

function cleanTitle(text: string): string {
  return text
    .replace(/^[,.\s]+|[,.\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPlace(text: string): { place: string | null; rest: string } {
  const match = text.match(/\b(?:at|in)\s+(?:the\s+)?([A-Za-z][A-Za-z0-9' -]{1,40})$/);
  if (!match || match.index === undefined) {
    return { place: null, rest: text };
  }
  const place = match[1].trim();
  if (/^\d/.test(place)) {
    return { place: null, rest: text };
  }
  return {
    place,
    rest: cleanTitle(text.slice(0, match.index)),
  };
}

export function extractPhones(text: string): string[] {
  const matches = text.match(PHONE) ?? [];
  return [...new Set(matches.map((phone) => phone.replace(/\s+/g, " ").trim()))];
}

export function extractFields(
  type: EntryType,
  text: string,
  time: TimeExtraction,
  dueAtIso: string | null,
  startAtIso: string | null,
): ParsedFields {
  const withoutTime = removeSpans(text, time.spans);
  const phones = type === "note" ? extractPhones(text) : [];

  if (type === "note" || type === "unknown") {
    return {
      title: null,
      body: type === "unknown" ? null : text,
      dueDate: null,
      dueAt: null,
      startAt: null,
      place: null,
      phones,
    };
  }

  const prefix = TITLE_PREFIXES[type];
  let titleSource = withoutTime.replace(prefix, "").trim();
  const placeResult =
    type === "event" ? extractPlace(titleSource) : { place: null, rest: titleSource };
  titleSource = cleanTitle(placeResult.rest);

  return {
    title: titleSource || null,
    body: null,
    dueDate: time.dueDate,
    dueAt: type === "reminder" || type === "task" ? dueAtIso : null,
    startAt: type === "event" ? startAtIso : null,
    place: placeResult.place,
    phones,
  };
}
