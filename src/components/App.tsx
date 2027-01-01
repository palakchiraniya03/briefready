"use client";

import { useEffect, useRef, useState } from "react";
import { buildReview, blankReview } from "@/lib/checker";
import { EXAMPLES, SAMPLE_OUTPUT } from "@/lib/examples";
import { getState, setState, useAppState, useSaveFailed, type AppState } from "@/lib/store";
import { MAX_REQUEST, MIN_REQUEST, reviewSchema, type Review } from "@/lib/types";
import Compose, { type Problem } from "./Compose";
import ReviewScreen from "./ReviewScreen";
import StepBar from "./StepBar";

const NO_NETWORK = "Could not reach BriefReady. Check your internet connection.";

export default function App() {
  const state = useAppState();
  const saveFailed = useSaveFailed();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [undo, setUndo] = useState<{ message: string; before: AppState } | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 12_000);
    return () => clearTimeout(timer);
  }, [undo]);

  function open(review: Review) {
    setProblem(null);
    setState({ review, view: "review", progress: {} });
    window.scrollTo(0, 0);
  }

  function withUndo(message: string, change: () => void) {
    const before = getState();
    change();
    setUndo({ message, before });
  }

  async function analyse() {
    if (request.current) return;
    const text = getState().draft.trim();
    if (text.length < MIN_REQUEST) {
      setProblem({
        message: text
          ? `That is too short to review. Paste at least ${MIN_REQUEST} characters.`
          : "Paste the client's message first, or pick an example below the box.",
        canFallBack: false,
      });
      return;
    }
    if (text.length > MAX_REQUEST) {
      setProblem({ message: `Shorten the message to ${MAX_REQUEST.toLocaleString("en")} characters or fewer.`, canFallBack: false });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ request: text }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      const review = reviewSchema.safeParse(data?.review);
      if (res.ok && review.success) return open(review.data);
      setProblem({
        message: typeof data?.message === "string" ? data.message : "The review could not be finished.",
        canFallBack: data?.code !== "bad_input",
      });
    } catch {
      if (!controller.signal.aborted) setProblem({ message: NO_NETWORK, canFallBack: true });
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  function startOver() {
    withUndo("Started over.", () => setState({ draft: "", review: null, view: "compose", progress: {} }));
    setProblem(null);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <header className="border-b border-ink bg-marker">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <p className="text-xl font-extrabold tracking-tight">BriefReady</p>
          {state?.view === "review" && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-text hover:bg-white/50" onClick={() => setState({ view: "compose" })}>Edit message</button>
              <button className="btn-text hover:bg-white/50" onClick={startOver}>Start over</button>
            </div>
          )}
        </div>
      </header>

      {saveFailed && (
        <p role="alert" className="bg-gap px-4 py-2 text-center">
          This browser is not letting BriefReady save your work. Copy the brief before you close the page.
        </p>
      )}

      <main>
        {state?.view === "review" && state.review ? (
          <ReviewScreen
            review={state.review}
            progress={state.progress ?? {}}
            onProgress={(progress) => setState({ progress })}
            onChange={(review, progress, undoMessage) =>
              undoMessage ? withUndo(undoMessage, () => setState({ review, progress })) : setState({ review, progress })
            }
          />
        ) : (
          <>
          <div className="mx-auto max-w-[1180px] px-4 pt-4 sm:px-6">
            <StepBar
              current={1}
              done={[]}
              onStep={state?.review ? (step) => setState({ view: "review", progress: { ...state.progress, step } }) : undefined}
            />
            <p className="mt-2 text-base font-bold leading-snug sm:text-xl">Paste your client&apos;s message below, then press “Review message”.</p>
          </div>
          <Compose
            draft={state?.draft ?? ""}
            ready={state !== null}
            busy={busy}
            problem={problem}
            hasReview={!!state?.review}
            onDraft={(draft) => {
              setProblem(null);
              setState({ draft });
            }}
            onAnalyse={analyse}
            onCancel={() => request.current?.abort()}
            onBack={() => setState({ view: "review" })}
            onTemplate={() => open(blankReview(getState().draft.trim()))}
            onSample={() => open(buildReview(EXAMPLES[0].text, SAMPLE_OUTPUT, "sample"))}
          />
          </>
        )}
      </main>

      <div aria-live="polite" className="fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 empty:hidden">
        {undo && (
          <p className="flex items-center gap-3 rounded-md bg-ink py-1 pl-4 pr-2 text-white shadow-lg">
            {undo.message}
            <button
              className="min-h-11 rounded px-3 font-semibold text-marker underline underline-offset-4"
              onClick={() => {
                setState(undo.before);
                setUndo(null);
              }}
            >
              Undo
            </button>
          </p>
        )}
      </div>
    </>
  );
}
