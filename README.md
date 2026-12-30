# structured-voice-parser

**"At 7" stays empty until the speaker picks AM or PM.**

`structured-voice-parser` turns a spoken or typed English sentence into a task, reminder, note, or event. It returns the fields an app needs to save, plus a follow-up question when a required detail is missing.

![Demo parsing a timed reminder into a due instant](./assets/demo-reminder.png)

In this demo, **Remind me at 7pm tomorrow to take the trash out** becomes a reminder titled **take the trash out**, due **2026-12-31T19:00:00+05:00**.

The library reads a transcript. Audio capture, confirmation, and storage stay in the calling app.

## See it in 30 seconds

```bash
git clone https://github.com/aminakhtar5595/structured-voice-parser.git
cd structured-voice-parser
npm install
npm run dev
```

Open [http://localhost:4317](http://localhost:4317). Click an example. The structured result appears beside the phrase.

```bash
npm test
npm run build
```

## What just parsed

| Phrase | Type | Result |
| --- | --- | --- |
| `Remind me at 7pm tomorrow to take the trash out` | `reminder` | Due `2026-12-31T19:00:00+05:00` |
| `Remind me at 7 to take the trash out` | `reminder` | Asks AM or PM. `dueAt` stays empty |
| `Remind me to call the dentist` | `reminder` | Asks what time to remind |
| `Buy milk` | `task` | Title `Buy milk` |
| `Call the dentist tomorrow` | `task` | Due date `2026-12-31` |
| `Sara's new number is 0300 1234567` | `note` | Body plus phone `0300 1234567` |
| `Team sync on Friday at 3pm` | `event` | Starts `2027-01-01T15:00:00+05:00` |
| `Remind me in 15 minutes to check the oven` | `reminder` | Due 15 minutes after `now` |

Those dates assume `now` is `2026-12-30T10:00:00.000Z` in `Asia/Karachi`.

## Add it to your app

```ts
import { parseVoice } from "./lib/voice-parser";

const result = parseVoice({
  transcript: "Remind me at 7pm tomorrow to take the trash out",
  locale: "en",
  timeZone: "Asia/Karachi",
});
```

A complete reminder comes back ready to confirm:

```json
{
  "type": "reminder",
  "fields": {
    "title": "take the trash out",
    "dueDate": "2026-12-31",
    "dueAt": "2026-12-31T19:00:00+05:00"
  },
  "confidence": 0.92,
  "missing": [],
  "uncertain": [],
  "followUp": null
}
```

If the hour is ambiguous, keep the entry unsaved and ask `followUp`:

```ts
const result = parseVoice({
  transcript: "Remind me at 7 to take the trash out",
  locale: "en",
  timeZone: "Asia/Karachi",
});

// result.fields.dueAt === null
// result.uncertain includes "dueAt"
// result.followUp === "Did you mean 7:00 AM or 7:00 PM?"
```

Pass `now` when you need a stable clock, such as in tests.

## What it returns

| Field | What it holds |
| --- | --- |
| `raw` / `text` | Original transcript and cleaned text |
| `type` | `task`, `reminder`, `note`, `event`, or `unknown` |
| `fields.title` | Short name for a task, reminder, or event |
| `fields.body` | Full text of a note |
| `fields.dueDate` | Calendar day as `YYYY-MM-DD` |
| `fields.dueAt` | Instant with offset for a task or reminder |
| `fields.startAt` | Instant with offset for an event |
| `fields.place` | Place spoken at the end of an event |
| `fields.phones` | Phone numbers found in a note |
| `confidence` | Score after classification and missing details |
| `missing` / `uncertain` | Required fields that are absent or unclear |
| `followUp` | The first question to ask the speaker |

Unsupported locales, unknown time zones, and invalid `now` values throw `VoiceParseError`.

## How a phrase is read

1. **Normalize.** Keep the raw words, drop fillers such as `um`, and produce clean text.
2. **Classify and extract.** Choose task, reminder, note, or event, then pull the title, dates, place, and phone numbers.
3. **Validate.** If a reminder has no clear time, return a follow-up question.

## Why it exists

Voice capture feels finished as soon as the sentence is transcribed. The save step still needs a type, a title, and a real instant. `structured-voice-parser` gives you that loop:

1. Parse the transcript with a locale and time zone
2. Show the extracted fields
3. Ask `followUp` before you store an incomplete reminder or event

## Limits

- English locales only (`en`, `en-US`, and other `en-*` tags)
- Classification and date parsing are rule-based
- Speech-to-text in the demo uses the browser Web Speech API and needs microphone permission
- The caller owns confirmation, storage, and retries

## Roadmap

- Locales beyond English
- More spoken date and time phrases
- Richer place extraction for tasks and reminders
