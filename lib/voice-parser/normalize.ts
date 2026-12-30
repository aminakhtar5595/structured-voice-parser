const LEADING_FILLERS =
  /^(?:(?:um+|uh+|er+|ah+|hmm+|like|okay|ok|so|well|you know)[,.\s]+)+/i;

const INLINE_FILLERS = /\b(?:um+|uh+|er+|ah+)\b[, ]*/gi;

export function normalizeTranscript(raw: string): string {
  let text = raw.replace(/\s+/g, " ").trim();
  text = text.replace(LEADING_FILLERS, "").trim();
  text = text.replace(INLINE_FILLERS, " ").replace(/\s+/g, " ").trim();
  return text;
}

export function isSupportedLocale(locale: string): boolean {
  const normalized = locale.trim().toLowerCase();
  return normalized === "en" || normalized.startsWith("en-");
}
