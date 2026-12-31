/**
 * Runs the test requests against the real Gemini API: npm run test:live (reads .env.local)
 * Uses one API call per request, so it is not part of the normal test run.
 */
import { it } from "vitest";
import { openDecisions } from "@/lib/brief";
import { buildReview } from "@/lib/checker";
import { analyseWithGemini } from "@/lib/gemini";
import { findQuote } from "@/lib/quotes";
import type { KeyDecision } from "@/lib/types";
import { accuracyProblems } from "../checks";
import { SAMPLES } from "../samples";

it.concurrent.for(SAMPLES)("$name", { timeout: 60_000 }, async (s, { expect }) => {
  const result = await analyseWithGemini(s.text);
  if (!result.ok) throw new Error(`Gemini: ${result.reason}`);
  const review = buildReview(s.text, result.output);
  const open = openDecisions(review);
  console.log(JSON.stringify({
    name: s.name, open,
    points: review.points.map((p) => `${p.status}${p.flag ? `(${p.flag})` : ""} ${p.category}: ${p.text} [${p.quotes.map((q) => q.text).join(" | ")}]`),
    conflicts: review.conflicts.map((c) => c.quotes.map((q) => q.text)),
    deliverables: review.deliverables.map((d) => `${d.title}: ${d.detail}`),
  }, null, 1));
  for (const p of review.points.filter((p) => p.status === "confirmed")) {
    expect(p.quotes.length).toBeGreaterThan(0);
    for (const q of p.quotes) expect(findQuote(s.text, q.text)).not.toBeNull();
  }
  for (const k of s.open) expect.soft(open, "expected open").toContain(k);
  for (const k of s.settled) expect.soft(open, "expected settled").not.toContain(k as KeyDecision);
  expect.soft(review.conflicts.length > 0, "conflict").toBe(s.conflict);
  const seen = review.points.map((p) => ({ ...p, quotes: p.quotes.map((q) => q.text) }));
  expect.soft(accuracyProblems(s.name, seen, review.deliverables.map((d) => d.title)), "accuracy").toEqual([]);
});
