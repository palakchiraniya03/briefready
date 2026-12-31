import { z } from "zod";
import { buildReview } from "@/lib/checker";
import { analyseWithGemini } from "@/lib/gemini";
import { MAX_REQUEST, MIN_REQUEST } from "@/lib/types";

export const maxDuration = 60;

const bodySchema = z.object({ request: z.string().trim().min(MIN_REQUEST).max(MAX_REQUEST) });

// Best-effort limit per server instance. The platform firewall is the real one.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

function tooMany(ip: string) {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

const fail = (status: number, code: string, message: string) =>
  Response.json({ code, message }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const raw = await req.text().catch(() => "");
  // Up to 4 bytes a character, plus JSON escaping.
  if (raw.length > MAX_REQUEST * 6) return fail(413, "too_long", `Please keep the message under ${MAX_REQUEST} characters.`);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400, "bad_input", "The message could not be read. Please try again.");
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return fail(400, "bad_input", `Paste a message between ${MIN_REQUEST} and ${MAX_REQUEST} characters.`);
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany(ip)) return fail(429, "slow_down", "That was a lot of reviews in a minute. Wait a moment, then try again.");

  const result = await analyseWithGemini(parsed.data.request);
  if (!result.ok) {
    return fail(
      503,
      result.reason,
      result.reason === "busy"
        ? "The AI service has reached its limit for now."
        : result.reason === "not_configured"
          ? "The AI service is not set up on this server."
          : "The AI service did not give a usable answer.",
    );
  }
  if (!result.output.isProjectRequest) {
    return fail(422, "not_a_request", "This does not look like a project request. Paste a message where someone asks you to build something.");
  }
  return Response.json(
    { review: buildReview(parsed.data.request, result.output) },
    { headers: { "cache-control": "no-store" } },
  );
}
