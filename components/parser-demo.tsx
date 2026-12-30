"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  parseVoice,
  VoiceParseError,
  type ParseVoiceResult,
} from "@/lib/voice-parser";

const EXAMPLES = [
  "Remind me at 7pm tomorrow to take the trash out",
  "Remind me at 7 to take the trash out",
  "Remind me to call the dentist",
  "Buy milk",
  "Call the dentist tomorrow",
  "Sara's new number is 0300 1234567",
  "Team sync on Friday at 3pm",
  "Remind me in 15 minutes to check the oven",
];

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
}

function fieldRows(result: ParseVoiceResult): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  const { fields } = result;
  if (fields.title) rows.push(["Title", fields.title]);
  if (fields.body) rows.push(["Body", fields.body]);
  if (fields.dueDate) rows.push(["Due date", fields.dueDate]);
  if (fields.dueAt) rows.push(["Due at", fields.dueAt]);
  if (fields.startAt) rows.push(["Starts at", fields.startAt]);
  if (fields.place) rows.push(["Place", fields.place]);
  if (fields.phones.length > 0) rows.push(["Phones", fields.phones.join(", ")]);
  return rows;
}

export function ParserDemo() {
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<ParseVoiceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [copied, setCopied] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const timeZone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    [],
  );

  function runParse(nextTranscript: string) {
    setError(null);
    setCopied(false);
    try {
      const parsed = parseVoice({
        transcript: nextTranscript,
        locale: "en",
        timeZone,
      });
      setResult(parsed);
    } catch (caught) {
      setResult(null);
      setError(
        caught instanceof VoiceParseError
          ? caught.message
          : "The parser could not read that phrase.",
      );
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  function startListening() {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setSpeechSupported(false);
      setError("This browser cannot capture speech. Type the phrase instead.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const pieces: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        pieces.push(event.results[index][0].transcript);
      }
      const spoken = pieces.join(" ").trim();
      setTranscript(spoken);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") {
        setError("Microphone access is blocked. Allow it, or type the phrase.");
      } else if (event.error === "no-speech") {
        setError("No speech was heard. Try again, or type the phrase.");
      } else {
        setError("Speech capture stopped. Type the phrase if you prefer.");
      }
    };
    recognition.onend = () => {
      setListening(false);
      const spoken = transcriptRef.current.trim();
      if (spoken) runParse(spoken);
    };
    recognitionRef.current = recognition;
    setError(null);
    setListening(true);
    recognition.start();
  }

  async function copyResult() {
    if (!result) return;
    await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const rows = result ? fieldRows(result) : [];

  return (
    <div className="min-h-full bg-[radial-gradient(circle_at_top,_oklch(0.97_0.02_80),_transparent_42%),linear-gradient(180deg,_oklch(0.985_0.01_85),_var(--background))]">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <header className="max-w-2xl">
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            Structured voice parser
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Turn a spoken sentence into typed data
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Speak or type a task, reminder, note, or event. The parser returns
            the entry type, extracted fields, and a follow-up question when a
            required detail is missing.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Capture</CardTitle>
              <CardDescription>
                Dates resolve in {timeZone}. English phrases only.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <label className="sr-only" htmlFor="transcript">
                Phrase to parse
              </label>
              <Textarea
                id="transcript"
                value={transcript}
                onChange={(event) => setTranscript(event.target.value)}
                placeholder="Remind me at 7pm tomorrow to take the trash out"
                className="min-h-32 text-base"
              />

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  className="sm:flex-1"
                  onClick={() => runParse(transcript)}
                >
                  Parse phrase
                </Button>
                {listening ? (
                  <Button
                    type="button"
                    size="lg"
                    variant="destructive"
                    onClick={stopListening}
                  >
                    <Square data-icon="inline-start" />
                    Stop
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={startListening}
                    disabled={!speechSupported}
                  >
                    <Mic data-icon="inline-start" />
                    Speak
                  </Button>
                )}
              </div>

              {listening ? (
                <p className="text-sm text-muted-foreground" role="status">
                  Listening. Speak the phrase, then press Stop.
                </p>
              ) : null}

              {!speechSupported ? (
                <p className="text-sm text-muted-foreground">
                  Speech capture is unavailable in this browser. Typing still
                  works.
                </p>
              ) : null}

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              <div>
                <p className="mb-2 text-sm font-medium">Try an example</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map((example) => (
                    <Button
                      key={example}
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-auto max-w-full whitespace-normal py-1.5 text-left"
                      onClick={() => {
                        setTranscript(example);
                        runParse(example);
                      }}
                    >
                      {example}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Structured result</CardTitle>
              <CardDescription>
                The library returns this object. It does not save the entry.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {!result && !error ? (
                <div className="rounded-lg border border-dashed px-4 py-10 text-center">
                  <p className="font-medium">No phrase parsed yet</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Parse an example to see the type, fields, and any follow-up
                    question.
                  </p>
                </div>
              ) : null}

              {result ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{result.type}</Badge>
                    <Badge variant="outline">
                      confidence {result.confidence.toFixed(2)}
                    </Badge>
                    {result.missing.map((field) => (
                      <Badge key={field} variant="destructive">
                        missing {field}
                      </Badge>
                    ))}
                    {result.uncertain.map((field) => (
                      <Badge key={field} variant="secondary">
                        uncertain {field}
                      </Badge>
                    ))}
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Clean text</p>
                    <p className="mt-1 text-base">{result.text || "—"}</p>
                  </div>

                  {rows.length > 0 ? (
                    <dl className="grid gap-3">
                      {rows.map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-sm text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="mt-0.5 break-words">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No fields were extracted from this phrase.
                    </p>
                  )}

                  {result.followUp ? (
                    <div className="rounded-lg bg-muted px-3 py-3">
                      <p className="text-sm text-muted-foreground">Follow-up</p>
                      <p className="mt-1 font-medium">{result.followUp}</p>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">JSON</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={copyResult}
                    >
                      {copied ? "Copied" : "Copy JSON"}
                    </Button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-5">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <section className="grid gap-4 md:grid-cols-3">
          <Card size="sm">
            <CardHeader>
              <CardTitle>1. Normalize</CardTitle>
              <CardDescription>
                Keep the raw words, drop fillers, and produce clean text.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>2. Classify and extract</CardTitle>
              <CardDescription>
                Choose task, reminder, note, or event, then pull dates, titles,
                and phone numbers.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>3. Validate</CardTitle>
              <CardDescription>
                If a reminder has no time, return a follow-up instead of guessing.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>
      </main>
    </div>
  );
}
