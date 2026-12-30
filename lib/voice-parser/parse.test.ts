import { describe, expect, it } from "vitest";
import { parseVoice, VoiceParseError } from "./index";

const NOW = "2026-12-30T10:00:00.000Z"; // 15:00 in Asia/Karachi, Wednesday
const ZONE = "Asia/Karachi";

function parse(transcript: string) {
  return parseVoice({
    transcript,
    locale: "en",
    now: NOW,
    timeZone: ZONE,
  });
}

describe("parseVoice", () => {
  it("asks the speaker to try again when the transcript is empty", () => {
    const result = parse("   ");
    expect(result.type).toBe("unknown");
    expect(result.followUp).toMatch(/task, reminder, note, or event/i);
  });

  it("rejects locales other than English", () => {
    expect(() =>
      parseVoice({ transcript: "hola", locale: "es", now: NOW, timeZone: ZONE }),
    ).toThrow(VoiceParseError);
  });

  it("turns a timed reminder into a due instant", () => {
    const result = parse("Remind me at 7pm tomorrow to take the trash out");
    expect(result.type).toBe("reminder");
    expect(result.fields.title?.toLowerCase()).toContain("take the trash out");
    expect(result.fields.dueAt).toBe("2026-12-31T19:00:00+05:00");
    expect(result.missing).toEqual([]);
    expect(result.followUp).toBeNull();
  });

  it("asks which half of the day when the hour has no am or pm", () => {
    const result = parse("Remind me at 7 to take the trash out");
    expect(result.type).toBe("reminder");
    expect(result.fields.dueAt).toBeNull();
    expect(result.uncertain).toContain("dueAt");
    expect(result.followUp).toMatch(/7:00 AM or 7:00 PM/);
  });

  it("asks for a time when a reminder has none", () => {
    const result = parse("Remind me to call the dentist");
    expect(result.type).toBe("reminder");
    expect(result.fields.title?.toLowerCase()).toContain("call the dentist");
    expect(result.missing).toContain("dueAt");
    expect(result.followUp).toMatch(/what time/i);
  });

  it("classifies an imperative as a task", () => {
    const result = parse("Buy milk");
    expect(result.type).toBe("task");
    expect(result.fields.title?.toLowerCase()).toBe("buy milk");
  });

  it("keeps a task due date when only a day is spoken", () => {
    const result = parse("Call the dentist tomorrow");
    expect(result.type).toBe("task");
    expect(result.fields.dueDate).toBe("2026-12-31");
    expect(result.fields.dueAt).toBeNull();
  });

  it("stores a note and pulls out a phone number", () => {
    const result = parse("Sara's new number is 0300 1234567");
    expect(result.type).toBe("note");
    expect(result.fields.body).toContain("0300 1234567");
    expect(result.fields.phones).toEqual(["0300 1234567"]);
  });

  it("resolves an event with a weekday and evening time", () => {
    const result = parse("Team sync on Friday at 3pm");
    expect(result.type).toBe("event");
    expect(result.fields.title?.toLowerCase()).toBe("team sync");
    expect(result.fields.startAt).toBe("2027-01-01T15:00:00+05:00");
  });

  it("strips filler words and keeps the raw transcript", () => {
    const result = parse("Um, remind me at 6pm to pick up the parcel");
    expect(result.raw).toBe("Um, remind me at 6pm to pick up the parcel");
    expect(result.text.toLowerCase().startsWith("remind me")).toBe(true);
    expect(result.fields.dueAt).toBe("2026-12-30T18:00:00+05:00");
  });

  it("resolves a relative reminder from the provided now", () => {
    const result = parse("Remind me in 15 minutes to check the oven");
    expect(result.type).toBe("reminder");
    expect(result.fields.dueAt).toBe("2026-12-30T15:15:00+05:00");
  });
});
