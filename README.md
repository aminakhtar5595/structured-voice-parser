# Structured voice parser

A TypeScript library that turns a spoken or typed English sentence into structured data: a task, reminder, note, or event, plus the fields an app needs to save it.

The repository also includes a small web demo. The library itself does not record audio, store entries, or render UI.

## What it returns

`parseVoice` accepts a transcript and returns:

- `raw` and cleaned `text`
- `type`: `task`, `reminder`, `note`, `event`, or `unknown`
- `fields`: title, body, due date, due time, start time, place, phone numbers
- `confidence`, `missing`, `uncertain`, and a `followUp` question when a required detail is absent

Example:

```ts
import { parseVoice } from "./lib/voice-parser";

const result = parseVoice({
  transcript: "Remind me at 7pm tomorrow to take the trash out",
  locale: "en",
  timeZone: "Asia/Karachi",
});
```

If the hour is ambiguous, such as `at 7`, the time field stays empty and `followUp` asks whether the speaker meant AM or PM.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:4317](http://localhost:4317).

```bash
npm test
npm run build
```

## Limits

- English locales only (`en`, `en-US`, and other `en-*` tags)
- Rule-based classification and date parsing, not a hosted model
- Speech-to-text in the demo uses the browser Web Speech API and needs microphone permission
- The caller owns confirmation, storage, and retries
