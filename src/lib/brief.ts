import { TBC } from "./checker";
import { spansOverlap } from "./quotes";
import {
  CATEGORIES, CATEGORY_LABELS, KEY_DECISIONS,
  type Category, type Conflict, type Deliverable, type Point, type Review, type Status,
} from "./types";

export const MAX_QUESTIONS = 6;

export const activeConflicts = (r: Review) => r.conflicts.filter((c) => !c.dismissed && !c.answer);

const touches = (c: Conflict, p: Point) =>
  p.category !== "project" && c.quotes.some((a) => p.quotes.some((b) => spansOverlap(a, b)));

export type PointView = Point & { shown: Status; inConflict: boolean };

/**
 * Points as they stand now, after answers and conflicts. A point caught in an open
 * conflict cannot be Confirmed; once the conflict is answered, the answer replaces it.
 */
export function viewPoints(r: Review): PointView[] {
  const open = activeConflicts(r);
  const settled = r.conflicts.filter((c) => c.answer && !c.dismissed);
  return r.points
    .filter((p) => !p.removed && !settled.some((c) => touches(c, p)))
    .map((p) => {
      const inConflict = !p.answer && open.some((c) => touches(c, p));
      const shown: Status = p.answer ? "confirmed" : inConflict && p.status === "confirmed" ? "unclear" : p.status;
      return { ...p, shown, inConflict };
    });
}

/** Everything still waiting for the client's answer, in the order the screen lists it. */
export function openItems(r: Review) {
  const points = viewPoints(r).filter((p) => p.shown !== "confirmed" && !p.inConflict);
  return [
    ...activeConflicts(r).map((c) => c.id),
    ...points.filter((p) => p.shown === "unclear").map((p) => p.id),
    ...points.filter((p) => p.shown === "missing").map((p) => p.id),
  ];
}

/** Key decisions that are not settled yet. */
export function openDecisions(r: Review) {
  const points = viewPoints(r);
  const conflicts = activeConflicts(r);
  return KEY_DECISIONS.filter((key) => {
    const mine = points.filter((p) => p.category === key);
    const settledByConflict = r.conflicts.some((c) => c.category === key && c.answer && !c.dismissed);
    return (
      conflicts.some((c) => c.category === key) ||
      mine.some((p) => p.shown !== "confirmed") ||
      (mine.length === 0 && !settledByConflict && !r.points.some((p) => p.category === key && p.removed))
    );
  });
}

export function readiness(r: Review) {
  const open = openDecisions(r);
  const otherConflicts = activeConflicts(r).filter((c) => !(open as string[]).includes(c.category)).length;
  const parts: string[] = [];
  if (open.length) parts.push(`${open.length} key decision${open.length === 1 ? "" : "s"} open`);
  if (otherConflicts) parts.push(`${otherConflicts} possible conflict${otherConflicts === 1 ? "" : "s"} to settle`);
  const ready = parts.length === 0;
  return { ready, open, label: ready ? "Ready to start: no key decisions open" : `Not ready to start: ${parts.join(", ")}` };
}

/** Suggested text for one brief field, built only from confirmed points and answers. */
export function suggestField(r: Review, category: Category): string {
  const lines: string[] = [];
  for (const p of viewPoints(r).filter((p) => p.category === category)) {
    if (p.answer) lines.push(`${p.text}: ${p.answer}`);
    else if (p.shown === "confirmed") lines.push(p.text);
    else if (p.inConflict) continue; // the conflict line below covers it
    else {
      const said = p.quotes.filter((q) => q.span).map((q) => `“${q.text}”`).join(", ");
      lines.push(`${p.text}: ${TBC}${said ? ` (client said ${said})` : ""}`);
    }
  }
  for (const c of r.conflicts.filter((c) => c.category === category && !c.dismissed)) {
    lines.push(c.answer ? c.answer : `${c.text}: ${TBC} (possible conflict)`);
  }
  if (lines.length) return lines.join("\n");
  // The user removed every point for this decision on purpose.
  if (r.points.some((p) => p.category === category && p.removed)) return "Not needed";
  return TBC;
}

export const fieldText = (r: Review, c: Category) => r.briefEdits[c] ?? suggestField(r, c);

/** Optional fields only appear when the request mentions them. */
export function briefFields(r: Review): Category[] {
  return CATEGORIES.filter(
    (c) =>
      c === "project" || (KEY_DECISIONS as readonly string[]).includes(c) || r.briefEdits[c] !== undefined ||
      viewPoints(r).some((p) => p.category === c) || r.conflicts.some((x) => x.category === c && !x.dismissed),
  );
}

export type Question = { id: string; text: string; options: string[]; category: Category; included: boolean; isConflict: boolean };

const PRIORITY: Category[] = ["project", "deadline", "features", "pages", "content", "responsibilities", "done", "design", "other"];

/** Conflicts first, then one question per decision in priority order, then the rest. */
export function questions(r: Review): Question[] {
  const seen = new Map<Category, number>();
  const fromPoints = viewPoints(r)
    .filter((p) => p.shown !== "confirmed" && !p.inConflict)
    .sort((a, b) => PRIORITY.indexOf(a.category) - PRIORITY.indexOf(b.category))
    .map((p) => {
      const round = seen.get(p.category) ?? 0;
      seen.set(p.category, round + 1);
      return { p, round };
    })
    .sort((a, b) => a.round - b.round);
  const all = [
    ...activeConflicts(r).map((c) => ({ id: c.id, text: c.question, options: [] as string[], category: c.category, isConflict: true })),
    ...fromPoints.map(({ p }) => ({ id: p.id, text: p.question, options: p.options, category: p.category, isConflict: false })),
  ];
  return all.map((q, i) => ({
    ...q,
    text: r.questionEdits[q.id] ?? q.text,
    included: r.questionIncluded[q.id] ?? i < MAX_QUESTIONS,
  }));
}

export function questionsText(r: Review): string {
  const picked = questions(r).filter((q) => q.included && q.text.trim());
  if (!picked.length) return "";
  const lines = picked.map((q, i) => {
    const options = q.options.length ? `\n   ${q.options.map((o) => `- ${o}`).join("\n   ")}` : "";
    return `${i + 1}. ${q.text.trim()}${options}`;
  });
  return `Hi! Thanks for your message. Before I start, could you help me with ${picked.length === 1 ? "one question" : "a few questions"}?\n\n${lines.join("\n")}`;
}

/** Details of an item that still wait for an answer are listed after its description. */
export function deliverableText(r: Review, d: Deliverable): string {
  const waiting = (d.open ?? []).filter(
    (o) => viewPoints(r).some((p) => p.category === o.category && p.shown !== "confirmed") || activeConflicts(r).some((c) => c.category === o.category),
  );
  // With no checked description, say so only while the brief still has something open.
  const unknown = d.unverified && (openItems(r).length > 0 || !readiness(r).ready) && `${TBC}.`;
  return [d.detail, unknown, waiting.length && `${waiting.map((o) => o.text).join(", ")}: ${TBC}.`].filter(Boolean).join(" ");
}

export function briefText(r: Review): string {
  const out = ["PROJECT BRIEF (DRAFT)", readiness(r).label, ""];
  for (const c of briefFields(r)) out.push(`${CATEGORY_LABELS[c]}:`, fieldText(r, c).trim() || TBC, "");
  const items = r.deliverables.map((d) => ({ ...d, detail: deliverableText(r, d) })).filter((d) => d.title.trim() || d.detail.trim());
  if (items.length) {
    out.push("Things to hand over:");
    for (const d of items) out.push(`[${d.agreed ? "x" : " "}] ${[d.title.trim(), d.detail.trim()].filter(Boolean).join(": ")}`);
    out.push("");
  }
  const conflicts = activeConflicts(r);
  if (conflicts.length) {
    out.push("Possible conflicts:");
    for (const c of conflicts) out.push(`- ${c.text}: ${c.quotes.map((q) => `“${q.text}”`).join(" and ")}`);
    out.push("");
  }
  return out.join("\n").trim();
}
