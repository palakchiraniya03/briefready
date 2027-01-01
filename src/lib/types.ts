import { z } from "zod";

/** The six decisions BriefReady always checks, whatever the model returns. */
export const KEY_DECISIONS = [
  "pages",
  "features",
  "content",
  "deadline",
  "responsibilities",
  "done",
] as const;

export const CATEGORIES = ["project", ...KEY_DECISIONS, "design", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export type KeyDecision = (typeof KEY_DECISIONS)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  project: "Project",
  pages: "Pages",
  features: "Features",
  content: "Content",
  deadline: "Deadline",
  responsibilities: "Who does what",
  done: "Done when",
  design: "Design style",
  other: "Other notes",
};

export const MIN_REQUEST = 10;
export const MAX_REQUEST = 6000;

// Saved state. The same schema checks what comes back from localStorage.
const quote = z.object({
  text: z.string(),
  /** Position in the original request, or null when the quote was not found. */
  span: z.tuple([z.number(), z.number()]).nullable(),
});

const point = z.object({
  id: z.string(),
  category: z.enum(CATEGORIES),
  status: z.enum(["confirmed", "unclear", "missing"]),
  text: z.string(),
  quotes: z.array(quote),
  /** Why code changed the model's label, if it did. */
  flag: z.enum(["quote", "vague"]).optional(),
  question: z.string(),
  options: z.array(z.string()),
  answer: z.string().optional(),
  removed: z.boolean().optional(),
});

const conflict = z.object({
  id: z.string(),
  category: z.enum(CATEGORIES),
  text: z.string(),
  quotes: z.array(quote),
  question: z.string(),
  answer: z.string().optional(),
  dismissed: z.boolean().optional(),
});

const deliverable = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  agreed: z.boolean(),
  /** The model's quote was not found, so its description is not shown. */
  unverified: z.boolean().optional(),
  /** Details waiting for an answer. Each is hidden once its category has nothing open. */
  open: z.array(z.object({ category: z.enum(CATEGORIES), text: z.string() })).optional(),
});

export const reviewSchema = z.object({
  source: z.enum(["ai", "template", "sample"]),
  request: z.string(),
  points: z.array(point),
  conflicts: z.array(conflict),
  deliverables: z.array(deliverable),
  briefEdits: z.partialRecord(z.enum(CATEGORIES), z.string()),
  questionEdits: z.record(z.string(), z.string()),
  questionIncluded: z.record(z.string(), z.boolean()),
});

export type Quote = z.infer<typeof quote>;
export type Point = z.infer<typeof point>;
export type Conflict = z.infer<typeof conflict>;
export type Deliverable = z.infer<typeof deliverable>;
export type Review = z.infer<typeof reviewSchema>;
export type Status = Point["status"];
