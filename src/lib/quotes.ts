import type { Quote } from "./types";

const APOSTROPHES = /['’‘ʼ`´′]/u;
const DOUBLE_QUOTES = /[“”„«»]/u;
const DASHES = /[‐‑‒–—]/u;
const WORD = /[\p{L}\p{N}\p{M}]/u;

/**
 * Normalises text for matching and remembers where each normalised character
 * came from, so a match can be highlighted in the original.
 * Ignored: letter case, runs of spacing, apostrophes, curly quotes and dash style.
 */
function normalise(text: string) {
  let out = "";
  const start: number[] = [];
  const end: number[] = [];
  let i = 0;
  for (const raw of text) {
    const next = i + raw.length;
    let chars = raw.normalize("NFKC").toLowerCase();
    if (APOSTROPHES.test(raw) || /[\u200b-\u200d\ufeff]/u.test(raw)) chars = "";
    else if (DOUBLE_QUOTES.test(raw)) chars = '"';
    else if (DASHES.test(raw)) chars = "-";
    else if (/^\s+$/u.test(chars)) chars = out === "" || out.endsWith(" ") ? "" : " ";
    for (const unit of chars.split("")) {
      out += unit;
      start.push(i);
      end.push(next);
    }
    i = next;
  }
  return { out, start, end };
}

/** Finds a quote in the request as whole words. Returns original positions, or null. */
export function findQuote(request: string, quote: string): [number, number] | null {
  const hay = normalise(request);
  // Models sometimes wrap a quote in quotation marks or end it with an ellipsis.
  const needle = normalise(quote)
    .out.trim()
    .replace(/^["\s]+|["\s]+$/g, "")
    .replace(/(\.{3})$/, "")
    .trim();
  if (!needle || !WORD.test(needle)) return null;

  for (let at = hay.out.indexOf(needle); at !== -1; at = hay.out.indexOf(needle, at + 1)) {
    const last = at + needle.length - 1;
    const cutsStart = WORD.test(needle[0]) && at > 0 && WORD.test(hay.out[at - 1]);
    const cutsEnd =
      WORD.test(needle[needle.length - 1]) &&
      last + 1 < hay.out.length &&
      WORD.test(hay.out[last + 1]);
    if (!cutsStart && !cutsEnd) return [hay.start[at], hay.end[last]];
  }
  return null;
}

export function verifyQuotes(request: string, quotes: string[]): Quote[] {
  const seen = new Set<string>();
  const result: Quote[] = [];
  for (const text of quotes) {
    const span = findQuote(request, text);
    // Show the client's own wording, not the model's copy of it.
    const shown = span ? request.slice(span[0], span[1]) : text.trim();
    const key = span ? span.join("-") : shown.toLowerCase();
    if (!shown || seen.has(key)) continue;
    seen.add(key);
    result.push({ text: shown, span });
  }
  return result;
}

export const spansOverlap = (a: Quote, b: Quote) =>
  !!a.span && !!b.span && a.span[0] < b.span[1] && b.span[0] < a.span[1];
