"use client";

import { useEffect, useRef, useState } from "react";
import { activeConflicts, briefText, openItems, questionsText, readiness, viewPoints } from "@/lib/brief";
import type { Progress } from "@/lib/store";
import { CATEGORY_LABELS, type Review } from "@/lib/types";
import BriefPanel from "./BriefPanel";
import CopyButton from "./CopyButton";
import MessagePanel from "./MessagePanel";
import PointsPanel from "./PointsPanel";
import QuestionsPanel from "./QuestionsPanel";
import StepBar, { type Step } from "./StepBar";

export type Change = (review: Review, undoMessage?: string) => void;

const isDone = (r: Review) => readiness(r).ready && openItems(r).length === 0;
const answers = (r: Review) => r.points.filter((p) => p.answer).length + r.conflicts.filter((c) => c.answer).length;
const SECTION = { 2: "questions", 3: "points", 4: "brief" };

const NOTICE = {
  ai: null,
  template: "This is a blank brief, made without AI. Add what the client told you as answers, and use the questions for the rest.",
  sample: "This is a saved example made by hand, not a live AI review. Your own message is still under “Edit message”.",
};

type Props = {
  review: Review;
  progress: Progress;
  onProgress: (progress: Progress) => void;
  onChange: (review: Review, progress: Progress, undoMessage?: string) => void;
};

export default function ReviewScreen({ review, progress, onProgress, onChange }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  const [jump, setJump] = useState(0);
  const [justCopied, setJustCopied] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const open = openItems(review);
  const done = isDone(review);
  const step: Step = progress.step ?? (done ? 4 : 2);
  const typing = answering !== null && open.includes(answering);

  /** Keeps the step in line with what just changed. */
  const change: Change = (after, undoMessage) => {
    const now: Progress = { ...progress };
    if (answers(after) > answers(review)) {
      now.step = 3;
      now.asked = true;
      saved.current = true;
      setAnswering(null);
    }
    if (!done && isDone(after)) delete now.step;
    if (done && !isDone(after) && !now.step) now.step = 3;
    if (briefText(after) !== briefText(review)) delete now.copied;
    onChange(after, now, undoMessage);
  };

  // After saving, put the keyboard back on the main button.
  useEffect(() => {
    if (!saved.current) return;
    saved.current = false;
    next.current?.focus({ preventScroll: true });
  }, [review]);

  useEffect(() => {
    if (!jump) return;
    const input = document.getElementById(`answer-${answering}`);
    input?.focus({ preventScroll: true });
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    input?.closest("[data-answer]")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    // Only a press of the button should move the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  function addAnswer() {
    const id = typing ? answering : open[0];
    if (!id) return;
    onProgress({ ...progress, step: 3 });
    setAnswering(id);
    setJustCopied(false);
    setJump((n) => n + 1);
  }

  function questionsCopied() {
    setJustCopied(true);
    onProgress({ ...progress, step: done ? 4 : 3, asked: true });
  }
  const briefCopied = () => onProgress({ ...progress, step: 4, copied: true });

  function goTo(to: Step) {
    onProgress({ ...progress, step: to });
    document.getElementById(SECTION[to])?.scrollIntoView();
  }
  const status = readiness(review);
  const points = viewPoints(review);
  const count = (s: string) => points.filter((p) => p.shown === s).length;
  const conflicts = activeConflicts(review).length;

  function select(id: string, scroll: boolean) {
    setSelected(id);
    if (scroll) {
      requestAnimationFrame(() => {
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.querySelector("[data-active=true]")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      });
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-4 sm:px-6">
      <StepBar
        current={step}
        done={[1, ...(progress.asked || done ? [2 as const] : []), ...(done ? [3 as const] : []), ...(progress.copied ? [4 as const] : [])]}
        onStep={goTo}
      />

      {/* On a phone the bar lets go while an answer is being typed, to leave room for the keyboard. */}
      <div className={`top-0 z-10 -mx-4 border-b border-line bg-white px-4 sm:sticky sm:-mx-6 sm:px-6 ${typing ? "" : "sticky"}`}>
        <div id="guide" className="flex flex-col gap-2 py-2 sm:py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p role="status" className="text-base font-bold leading-snug sm:text-2xl">
            {step === 3 && justCopied && <span className="block text-sm font-semibold">Questions copied. Send them to your client.</span>}
            {step === 4 ? (
              done ? "Everything is decided. Your brief is ready." : "Some things are still open. You can copy the brief as it is."
            ) : open.length === 0 ? (
              "There is nothing left to ask."
            ) : step === 2 ? (
              <>These things are not clear yet. Send <a className="underline underline-offset-4" href="#questions">these questions</a> to your client.</>
            ) : (
              `When your client replies, add each answer here. ${open.length} left.`
            )}
          </p>
          <div className="flex min-h-12 flex-none items-center">
            {step === 4 || open.length === 0 ? (
              <CopyButton key="brief" main text={briefText(review)} label="Copy brief" onCopied={briefCopied} />
            ) : step === 2 ? (
              <CopyButton key="questions" main text={questionsText(review)} label="Copy questions" disabled={!questionsText(review)} onCopied={questionsCopied} />
            ) : typing ? (
              <p className="text-soft">Type the answer, then press “Save answer”.</p>
            ) : (
              <button ref={next} className="btn btn-dark min-h-12 px-6" onClick={addAnswer}>Add next answer</button>
            )}
          </div>
        </div>
        <nav aria-label="Sections" className="flex gap-4 overflow-x-auto xl:hidden">
          {[["message", "Message"], ["points", "Found"], ["brief", "Brief"], ["questions", "Questions"]].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="flex min-h-11 items-center font-semibold underline underline-offset-4">{label}</a>
          ))}
        </nav>
      </div>

      <div role="status">
        <h1 className="mt-4 text-base font-bold">{status.label}</h1>
      </div>
      <p className="mt-1 text-sm text-soft">
        {status.open.length > 0 && <>Still open: {status.open.map((k) => CATEGORY_LABELS[k].toLowerCase()).join(", ")}. </>}
        {count("confirmed") + review.conflicts.filter((c) => c.answer && !c.dismissed).length} confirmed, {count("unclear")} unclear, {count("missing")} missing
        {conflicts > 0 && `, ${conflicts} possible conflict${conflicts === 1 ? "" : "s"}`}.
      </p>
      {NOTICE[review.source] && <p className="mt-3 max-w-[80ch] bg-vague px-3 py-2">{NOTICE[review.source]}</p>}

      <div className="mt-6 grid items-start gap-x-8 gap-y-12 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.15fr)_minmax(0,1.15fr)]">
        <MessagePanel review={review} selected={selected} />
        <PointsPanel review={review} selected={selected} onSelect={select} onChange={change} answering={answering} onAnswering={setAnswering} />
        <div className="grid min-w-0 gap-12">
          <BriefPanel review={review} onChange={change} onCopied={briefCopied} />
          <QuestionsPanel review={review} onChange={change} onCopied={questionsCopied} onAnswer={addAnswer} />
        </div>
      </div>
    </div>
  );
}
