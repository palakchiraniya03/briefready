import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyseWithGemini } from "@/lib/gemini";

const LITE = "gemini-3.5-flash-lite";
const FLASH = "gemini-3.8-flash";
const OLDER = "gemini-3.6-flash";

const answer = () =>
  Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ isProjectRequest: false, points: [], gaps: [], conflicts: [], deliverables: [] }) }] } }],
  });
const status = (code: number) => new Response("{}", { status: code });

let calls: { model: string; at: number }[];
let limits: number[];

/** Answers each call with the next reply, and records which model was asked and when. */
function gemini(...replies: (() => Response | Promise<Response>)[]) {
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push({ model: url.match(/models\/([^:]+):/)![1], at: Date.now() });
    return (replies.shift() ?? (() => status(500)))();
  });
}

async function run() {
  const result = analyseWithGemini("Need a website for my bakery");
  await vi.runAllTimersAsync();
  return result;
}

describe("Gemini retry and time limits", () => {
  beforeEach(() => {
    calls = [];
    limits = [];
    vi.useFakeTimers({ now: 0 });
    vi.stubEnv("GEMINI_API_KEY", "test");
    vi.stubEnv("GEMINI_MODELS", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      limits.push(ms);
      return new AbortController().signal;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries the first model once, one second after a 503", async () => {
    gemini(() => status(503), answer);
    expect((await run()).ok).toBe(true);
    expect(calls).toEqual([{ model: LITE, at: 0 }, { model: LITE, at: 1_000 }]);
  });

  it("moves to the backups after a second 503", async () => {
    gemini(() => status(503), () => status(503), () => status(503), () => status(503));
    expect(await run()).toEqual({ ok: false, reason: "busy" });
    expect(calls.map((c) => c.model)).toEqual([LITE, LITE, FLASH, OLDER]);
  });

  it.each([429, 500])("does not retry after a %i", async (code) => {
    gemini(() => status(code), answer);
    expect((await run()).ok).toBe(true);
    expect(calls.map((c) => c.model)).toEqual([LITE, FLASH]);
  });

  it("allows 12 seconds an attempt and 25 seconds in total", async () => {
    const slow = () => new Promise<Response>((_, reject) => setTimeout(() => reject(new Error("TimeoutError")), limits.at(-1)));
    gemini(slow, slow, slow);
    expect((await run()).ok).toBe(false);
    // The third model is not started: only one second of the total is left.
    expect(limits).toEqual([12_000, 12_000]);
    expect(Date.now()).toBe(24_000);
  });
});
