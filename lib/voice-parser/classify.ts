import type { EntryType } from "./types";

const REMINDER =
  /\b(remind me|reminder|don't forget|do not forget|dont forget)\b/i;
const EVENT =
  /\b(meeting|sync|stand-?up|appointment|interview|dinner|lunch|flight|conference|call with)\b/i;
const NOTE =
  /\b(note that|note:|fyi|password|wifi|wi-fi|phone number|number is|remember that)\b/i;
const TASK =
  /\b(need to|have to|must|todo|to-do|remember to|please|call|buy|send|email|pay|pick up|finish|write|book|submit|order|take out)\b/i;

export function classifyEntry(
  text: string,
  hasSchedule: boolean,
): { type: EntryType; confidence: number } {
  if (!text || text.split(/\s+/).length === 0) {
    return { type: "unknown", confidence: 0.1 };
  }

  if (REMINDER.test(text)) {
    return { type: "reminder", confidence: hasSchedule ? 0.92 : 0.78 };
  }
  if (EVENT.test(text)) {
    return { type: "event", confidence: hasSchedule ? 0.9 : 0.74 };
  }
  if (NOTE.test(text)) {
    return { type: "note", confidence: 0.84 };
  }
  if (TASK.test(text)) {
    return { type: "task", confidence: 0.86 };
  }
  if (text.length < 3) {
    return { type: "unknown", confidence: 0.2 };
  }
  return { type: "note", confidence: 0.7 };
}
