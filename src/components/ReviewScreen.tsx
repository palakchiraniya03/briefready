"use client";

import { useState } from "react";
import { activeConflicts, readiness, viewPoints } from "@/lib/brief";
import { CATEGORY_LABELS, type Review } from "@/lib/types";
import BriefPanel from "./BriefPanel";
import { goToAnswer } from "./go-to-answer";
import MessagePanel from "./MessagePanel";
import PointsPanel from "./PointsPanel";
import QuestionsPanel from "./QuestionsPanel";

export type Change = (review: Review, undoMessage?: string) => void;

const NOTICE = {
  ai: null,
  template: "This is a blank brief, made without AI. Add what the client told you as answers, and use the questions for the rest.",
  sample: "This is a saved example made by hand, not a live AI review. Your own message is still under “Edit message”.",
};

export default function ReviewScreen({ review, onChange }: { review: Review; onChange: Change }) {
  const [selected, setSelected] = useState<string | null>(null);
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
    <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-6 sm:px-6">
      <div role="status">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{status.label}</h1>
      </div>
      <p className="mt-2 text-soft">
        {status.open.length > 0 && <>Still to settle: {status.open.map((k) => CATEGORY_LABELS[k].toLowerCase()).join(", ")}. </>}
        {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing
        {conflicts > 0 && `, ${conflicts} possible conflict${conflicts === 1 ? "" : "s"}`}.
      </p>
      <p className="mt-2 max-w-[80ch]">
        {status.ready ? (
          <><strong>Next:</strong> read through the brief, then <a className="font-semibold underline underline-offset-4" href="#brief">copy it</a>.</>
        ) : (
          <><strong>Next:</strong> <a className="font-semibold underline underline-offset-4" href="#questions">copy the questions</a> and send them to the client. When they reply, <button type="button" className="font-semibold underline underline-offset-4" onClick={goToAnswer}>add their answers</button>.</>
        )}
      </p>
      {NOTICE[review.source] && <p className="mt-4 max-w-[80ch] bg-vague px-3 py-2">{NOTICE[review.source]}</p>}

      <nav aria-label="Sections" className="sticky top-0 z-10 -mx-4 mt-4 flex gap-4 overflow-x-auto border-b border-line bg-white px-4 sm:-mx-6 sm:px-6 xl:hidden">
        {[["message", "Message"], ["points", "Review"], ["brief", "Brief"], ["questions", "Questions"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="flex min-h-11 items-center font-semibold underline underline-offset-4">{label}</a>
        ))}
      </nav>

      <div className="mt-6 grid items-start gap-x-8 gap-y-12 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.15fr)_minmax(0,1.15fr)]">
        <MessagePanel review={review} selected={selected} />
        <PointsPanel review={review} selected={selected} onSelect={select} onChange={onChange} />
        <div className="grid min-w-0 gap-12">
          <BriefPanel review={review} onChange={onChange} />
          <QuestionsPanel review={review} onChange={onChange} />
        </div>
      </div>
    </div>
  );
}
