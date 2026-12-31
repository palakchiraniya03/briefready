import type { ModelOutput } from "./model-output";
import { findQuote, verifyQuotes } from "./quotes";
import { KEY_DECISIONS, type Category, type KeyDecision, type Point, type Review } from "./types";

export const TBC = "To be confirmed";

const DEFAULTS: Record<KeyDecision, { text: string; question: string }> = {
  pages: { text: "Pages needed", question: "Which pages do you need? For example: home, about, contact." },
  features: { text: "Features needed", question: "What should people be able to do on it?" },
  content: { text: "Text, photos and other content", question: "What text, photos or other content should it include, and is it ready?" },
  deadline: { text: "Delivery date", question: "When do you need it finished?" },
  responsibilities: { text: "Who provides and approves what", question: "Who will send the content, and who will approve the work?" },
  done: { text: "What counts as finished", question: "What must be working for you to call this finished?" },
};

const FALLBACK_QUESTION: Record<Category, string> = {
  ...(Object.fromEntries(KEY_DECISIONS.map((k) => [k, DEFAULTS[k].question])) as Record<KeyDecision, string>),
  project: "What is the project, in one sentence?",
  design: "What style do you have in mind? A link to a site you like helps.",
  other: "Could you tell me a bit more about this?",
};

const DEADLINE_OPTIONS = ["Within 1 week", "Within 1 month", "Another date"];
const DESIGN_OPTIONS = ["Clean and simple", "Bold and colourful", "Like a site I will send you"];

const VAGUE_DEADLINE =
  /\b(quick(ly)?|fast|asap|as soon as possible|soon|urgent(ly)?|early|jaldi|jald|shortly|right away|immediately)\b/i;
const VAGUE_DESIGN =
  /\b(modern|nice|clean|good[- ]looking|professional|premium|attractive|beautiful|cool|stylish|classy|sleek|achha|accha|badhiya)\b/i;
// A number, month, weekday or named relative day makes a deadline concrete enough to confirm.
const CONCRETE_DATE =
  /\d|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b|\b(today|tonight|tomorrow|kal|one|two|three|four|five|six|seven|eight|nine|ten|next (week|month)|end of (the )?(week|month|year))\b/i;

// Words that only hand out the job. Any other word in the quote may describe a style, so the point is kept.
const JOB_WORDS = new Set(
  ("you we i they will ll should would can must need to please also and the a all of our your my " +
    "handle handles do does take takes care manage manages " +
    "design designing website web site app ui work hosting domain setup development").split(" "),
);

/** "You handle the design" says who does it, not how it should look. */
function onlySaysWhoDesigns(quote: string) {
  const words = quote.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return (
    words.some((w) => ["you", "we", "i", "they"].includes(w)) &&
    words.some((w) => w === "design" || w === "designing") &&
    words.every((w) => JOB_WORDS.has(w))
  );
}

function isVague(category: Category, quotes: string[]) {
  const said = quotes.join(" ");
  if (category === "deadline") return VAGUE_DEADLINE.test(said) && !CONCRETE_DATE.test(said);
  // "Modern" on its own says little; "modern, dark blue, like example.com" says more.
  if (category === "design") return VAGUE_DESIGN.test(said) && said.trim().split(/\s+/).length <= 4;
  return false;
}

function meaningOptions(category: Category, fromModel: string[]) {
  if (category === "deadline") return DEADLINE_OPTIONS;
  const options = fromModel.length >= 2 ? fromModel : category === "design" ? DESIGN_OPTIONS : fromModel;
  return [...new Set(options)];
}

const emptyReview = (request: string, source: Review["source"]): Review => ({
  source,
  request,
  points: [],
  conflicts: [],
  deliverables: [],
  briefEdits: {},
  questionEdits: {},
  questionIncluded: {},
});

function missingPoint(id: string, category: KeyDecision): Point {
  return { id, category, status: "missing", quotes: [], options: category === "deadline" ? DEADLINE_OPTIONS : [], ...DEFAULTS[category] };
}

/** Turns model output into a review. Every label is decided here, not by the model. */
export function buildReview(request: string, output: ModelOutput, source: Review["source"] = "ai"): Review {
  const review = emptyReview(request, source);

  output.points.forEach((p, i) => {
    const quotes = verifyQuotes(request, p.quotes);
    // Nothing to check it against: drop it, so the fixed list reports a key decision as Missing.
    if (!quotes.length) return;
    if (p.category === "design" && quotes.every((q) => q.span && onlySaysWhoDesigns(q.text))) return;
    const verified = quotes.every((q) => q.span);
    const vague = isVague(p.category, quotes.map((q) => q.text));
    const confirmed = verified && p.clarity === "clear" && !vague;
    review.points.push({
      id: `p${i}`,
      category: p.category,
      status: confirmed ? "confirmed" : "unclear",
      text: p.text,
      quotes,
      ...(!verified ? { flag: "quote" as const } : vague && p.clarity === "clear" ? { flag: "vague" as const } : {}),
      question: p.question || FALLBACK_QUESTION[p.category],
      options: meaningOptions(p.category, p.options),
    });
  });

  output.conflicts.forEach((c, i) => {
    const quotes = verifyQuotes(request, [c.quoteA, c.quoteB]);
    // A conflict needs two different places in the message. Otherwise there is nothing to compare.
    if (quotes.length < 2) return;
    review.conflicts.push({
      id: `c${i}`,
      category: c.category,
      text: c.text,
      quotes,
      question: c.question || `You mentioned “${quotes[0].text}” and “${quotes[1].text}”. Which one is right?`,
    });
  });

  output.gaps.forEach((g, i) => {
    review.points.push({
      id: `g${i}`,
      category: g.category,
      status: "missing",
      text: g.text,
      quotes: [],
      question: g.question || FALLBACK_QUESTION[g.category],
      options: g.category === "deadline" ? DEADLINE_OPTIONS : [],
    });
  });

  // The fixed list: a key decision nobody mentioned is always reported.
  for (const key of KEY_DECISIONS) {
    const covered =
      review.points.some((p) => p.category === key) || review.conflicts.some((c) => c.category === key);
    if (!covered) review.points.push(missingPoint(`m-${key}`, key));
  }

  output.deliverables.forEach((d, i) => {
    const supported = findQuote(request, d.quote) !== null;
    const detail = supported ? d.detail : "";
    const open = d.toConfirm.length ? `${d.toConfirm.join(", ")}: ${TBC}.` : detail ? "" : `${TBC}.`;
    review.deliverables.push({
      id: `d${i}`,
      title: d.title,
      detail: [detail && (/[.!?]$/.test(detail) ? detail : `${detail}.`), open].filter(Boolean).join(" "),
      agreed: false,
    });
  });

  return review;
}

/** A review with every key decision open, for when the AI service is unavailable. */
export function blankReview(request: string): Review {
  const review = emptyReview(request, "template");
  review.points = [
    { id: "m-project", category: "project", status: "missing", text: "What the project is", quotes: [], options: [], question: FALLBACK_QUESTION.project },
    ...KEY_DECISIONS.map((k) => missingPoint(`m-${k}`, k)),
  ];
  return review;
}
