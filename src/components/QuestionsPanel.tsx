"use client";

import { questions, questionsText } from "@/lib/brief";
import type { Review } from "@/lib/types";
import CopyButton from "./CopyButton";
import type { Change } from "./ReviewScreen";

type Props = { review: Review; onChange: Change; onCopied: () => void; onAnswer: () => void };

export default function QuestionsPanel({ review, onChange, onCopied, onAnswer }: Props) {
  const list = questions(review);
  const picked = list.filter((q) => q.included);
  const spare = list.filter((q) => !q.included);
  const include = (id: string, on: boolean) => onChange({ ...review, questionIncluded: { ...review.questionIncluded, [id]: on } });

  return (
    <section id="questions" aria-labelledby="questions-title" className="min-w-0 scroll-mt-28 bg-wash p-4 sm:p-5">
      <h2 id="questions-title" className="text-xl font-bold">Ask the client</h2>
      {list.length === 0 ? (
        <p className="mt-2">No questions left. Every decision has an answer.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-soft">Most important first. Nothing is sent for you: copy the list into your own chat or email.</p>
          {picked.length === 0 && <p className="mt-3">You left out every question. Add one back below.</p>}
          <ol className="mt-3 grid gap-4">
            {picked.map((q, i) => (
              <li key={q.id}>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`q-${q.id}`} className="font-semibold">Question {i + 1}{q.isConflict && " (possible conflict)"}</label>
                  <button className="btn-text" aria-label={`Leave out question ${i + 1}`} onClick={() => include(q.id, false)}>Leave out</button>
                </div>
                <textarea
                  id={`q-${q.id}`}
                  className="field grow-text resize-y"
                  rows={2}
                  maxLength={500}
                  value={q.text}
                  onChange={(e) => onChange({ ...review, questionEdits: { ...review.questionEdits, [q.id]: e.target.value } })}
                />
                {q.options.length > 0 && <p className="mt-1 text-sm">Options sent with it: {q.options.join(" / ")}</p>}
              </li>
            ))}
          </ol>
          {spare.length > 0 && (
            <div className="mt-5">
              <h3 className="font-semibold">Left out to keep it short</h3>
              <ul>
                {spare.map((q) => (
                  <li key={q.id} className="flex items-start justify-between gap-3 py-1">
                    <span className="py-1">{q.text}</span>
                    <button className="btn-text flex-none" aria-label={`Add question: ${q.text}`} onClick={() => include(q.id, true)}>Add</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-5"><CopyButton text={questionsText(review)} label="Copy questions" disabled={!questionsText(review)} onCopied={onCopied} /></div>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
            <p className="font-semibold">Got a reply?</p>
            <button type="button" className="btn btn-line" onClick={onAnswer}>Add the client&apos;s answers</button>
          </div>
        </>
      )}
    </section>
  );
}
