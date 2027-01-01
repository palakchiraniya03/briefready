import { z } from "zod";
import { CATEGORIES } from "./types";

const category = z.enum(CATEGORIES);

const modelPoint = z.object({
  category,
  clarity: z.enum(["clear", "vague"]),
  text: z.string(),
  quotes: z.array(z.string()),
  question: z.string(),
  options: z.array(z.string()),
});
const modelGap = z.object({ category, text: z.string(), question: z.string() });
const modelConflict = z.object({
  category,
  text: z.string(),
  quoteA: z.string(),
  quoteB: z.string(),
  question: z.string(),
});
const modelDeliverable = z.object({
  title: z.string(),
  detail: z.string(),
  quote: z.string(),
  toConfirm: z.array(z.object({ category, text: z.string() })),
});

/** What we ask Gemini for. */
export const modelSchema = z.object({
  isProjectRequest: z.boolean(),
  points: z.array(modelPoint),
  gaps: z.array(modelGap),
  conflicts: z.array(modelConflict),
  deliverables: z.array(modelDeliverable),
});
export type ModelOutput = z.infer<typeof modelSchema>;

export function modelJsonSchema() {
  const schema: Record<string, unknown> = { ...z.toJSONSchema(modelSchema) };
  delete schema.$schema;
  return schema;
}

const clean = (s: string, max = 300) => s.replace(/\s+/g, " ").trim().slice(0, max);

function validItems<T>(schema: z.ZodType<T>, value: unknown, max: number): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  }).slice(0, max);
}

/**
 * Validates model output. One malformed item is dropped rather than failing the
 * whole review; anything that is not the expected object at all returns null.
 */
export function parseModelOutput(raw: unknown): ModelOutput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.isProjectRequest !== "boolean" || !Array.isArray(data.points)) return null;
  const output: ModelOutput = {
    isProjectRequest: data.isProjectRequest,
    points: validItems(modelPoint, data.points, 25)
      .map((p) => ({
        ...p,
        text: clean(p.text),
        question: clean(p.question),
        options: p.options.map((o) => clean(o, 80)).filter(Boolean).slice(0, 4),
      }))
      .filter((p) => p.text),
    gaps: validItems(modelGap, data.gaps, 10)
      .map((g) => ({ ...g, text: clean(g.text), question: clean(g.question) }))
      .filter((g) => g.text),
    conflicts: validItems(modelConflict, data.conflicts, 6)
      .map((c) => ({ ...c, text: clean(c.text), question: clean(c.question) }))
      .filter((c) => c.text),
    deliverables: validItems(modelDeliverable, data.deliverables, 15)
      .map((d) => ({
        ...d,
        title: clean(d.title, 120),
        detail: clean(d.detail),
        toConfirm: d.toConfirm.map((t) => ({ ...t, text: clean(t.text, 120) })).filter((t) => t.text).slice(0, 5),
      }))
      .filter((d) => d.title),
  };
  // Items were returned but none were usable: treat as a failed response.
  if (output.isProjectRequest && !output.points.length && !output.gaps.length) return null;
  return output;
}
