"use client";

import { useEffect, useRef, useState } from "react";
import { activeConflicts, viewPoints, type PointView } from "@/lib/brief";
import { CATEGORY_LABELS, type Conflict, type Point, type Quote, type Review, type Status } from "@/lib/types";
import type { Change } from "./ReviewScreen";

type Select = (id: string, scroll: boolean) => void;
type Answering = { open: boolean; onOpen: (open: boolean) => void };

const GROUPS: { status: Status; title: string; colour: string; means: string; empty: string }[] = [
  { status: "unclear", title: "Unclear", colour: "bg-vague", means: "The client said this, but it could mean different things.", empty: "Nothing unclear is left." },
  { status: "missing", title: "Missing", colour: "bg-gap", means: "The client did not mention this.", empty: "Nothing is missing." },
  { status: "confirmed", title: "Confirmed", colour: "bg-yes", means: "The client said this clearly, or you added their answer.", empty: "Nothing is confirmed yet." },
];

type Props = {
  review: Review;
  selected: string | null;
  onSelect: Select;
  onChange: Change;
  answering: string | null;
  onAnswering: (id: string | null) => void;
};

export default function PointsPanel({ review, selected, onSelect, onChange, answering, onAnswering }: Props) {
  const [showConfirmed, setShowConfirmed] = useState(false);
  const answerState = (id: string): Answering => ({ open: answering === id, onOpen: (open) => onAnswering(open ? id : null) });
  const points = viewPoints(review);
  const conflicts = activeConflicts(review);
  const settled = review.conflicts.filter((c) => c.answer && !c.dismissed);

  const patchPoint = (id: string, patch: Partial<Point>, undo?: string) =>
    onChange({ ...review, points: review.points.map((p) => (p.id === id ? { ...p, ...patch } : p)) }, undo);
  const patchConflict = (id: string, patch: Partial<Conflict>, undo?: string) =>
    onChange({ ...review, conflicts: review.conflicts.map((c) => (c.id === id ? { ...c, ...patch } : c)) }, undo);

  return (
    <section id="points" aria-labelledby="points-title" className="min-w-0 scroll-mt-28">
      <h2 id="points-title" className="text-xl font-bold">What we found</h2>
      <p className="mt-1 text-sm text-soft">Check each point. We check that quotes are in the message. Only you can tell what they mean.</p>

      {conflicts.length > 0 && (
        <div className="mt-5">
          <h3 className="font-bold"><span className="tag bg-clash text-base">Possible conflict</span></h3>
          <ul>
            {conflicts.map((c) => (
              <li key={c.id} className="border-b border-line py-4">
                <p className="font-semibold">{c.text}</p>
                <Quotes quotes={c.quotes} onShow={() => onSelect(c.id, true)} />
                <p className="mt-1"><span className="text-soft">Ask:</span> {review.questionEdits[c.id] ?? c.question}</p>
                <Answer
                  {...answerState(c.id)}
                  id={c.id}
                  options={c.quotes.map((q) => q.text)}
                  onSave={(answer) => patchConflict(c.id, { answer }, "Conflict settled with the client's answer.")}
                  extra={<button className="btn-text" onClick={() => patchConflict(c.id, { dismissed: true }, "Conflict dismissed.")}>Not a conflict</button>}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {GROUPS.map((g) => {
        const items = points.filter((p) => p.shown === g.status);
        const answered = g.status === "confirmed" ? settled : [];
        return (
          <div key={g.status} className="mt-6">
            <h3 className="font-bold">
              <span className={`tag text-base ${g.colour}`}>{g.title}</span> <span className="font-normal text-soft">{items.length + answered.length}</span>
            </h3>
            <p className="mt-1 text-sm text-soft">{g.means}</p>
            {items.length + answered.length === 0 ? (
              <p className="mt-2 text-soft">{g.empty}</p>
            ) : g.status === "confirmed" ? (
              <button type="button" className="btn btn-line mt-2 min-h-10 text-sm" aria-expanded={showConfirmed} onClick={() => setShowConfirmed(!showConfirmed)}>
                {showConfirmed ? "Hide" : "Show"}
              </button>
            ) : null}
            {(g.status !== "confirmed" || showConfirmed) && <ul>
              {items.map((p) => (
                <PointItem key={p.id} point={p} question={review.questionEdits[p.id] ?? p.question} answering={answerState(p.id)} selected={selected === p.id} onSelect={onSelect} onPatch={(patch, undo) => patchPoint(p.id, patch, undo)} />
              ))}
              {answered.map((c) => (
                <li key={c.id} className="border-b border-line py-4">
                  <p className="text-sm text-soft">{CATEGORY_LABELS[c.category]}</p>
                  <p className="font-semibold">{c.answer}</p>
                  <p className="text-sm text-soft">Client&apos;s answer, added by you. It settled “{c.text}”.</p>
                  <button className="btn-text" onClick={() => patchConflict(c.id, { answer: undefined })}>Reopen conflict</button>
                </li>
              ))}
            </ul>}
          </div>
        );
      })}
    </section>
  );
}

type ItemProps = {
  point: PointView;
  question: string;
  answering: Answering;
  selected: boolean;
  onSelect: Select;
  onPatch: (patch: Partial<Point>, undo?: string) => void;
};

function PointItem({ point: p, question, answering, selected, onSelect, onPatch }: ItemProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(p.text);
  const hasMatch = p.quotes.some((q) => q.span);

  return (
    <li className={`border-b border-line py-4 ${selected ? "bg-wash shadow-[-8px_0_0_var(--color-wash),8px_0_0_var(--color-wash)]" : ""}`}>
      <p className="text-sm text-soft">{CATEGORY_LABELS[p.category]}</p>
      {editing ? (
        <form
          className="mt-1 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            onPatch({ text: text.trim() });
            setEditing(false);
          }}
        >
          <input autoFocus aria-label="Point text" className="field min-w-0 flex-1 basis-52" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-line" disabled={!text.trim()}>Save</button>
          <button type="button" className="btn btn-line" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      ) : (
        <p className="font-semibold">{p.text}{p.answer && `: ${p.answer}`}</p>
      )}

      {p.answer ? (
        <p className="text-sm text-soft">Client&apos;s answer, added by you.</p>
      ) : p.quotes.length ? (
        <Quotes quotes={p.quotes} onShow={hasMatch ? () => onSelect(p.id, true) : undefined} />
      ) : (
        <p className="text-sm text-soft">Not stated in the message</p>
      )}
      {!p.answer && p.flag === "quote" && <p className="mt-1 font-semibold text-[#8a3b00]">Quote not verified, needs review</p>}
      {p.inConflict && <p className="mt-1 text-sm">Part of a possible conflict. Settle that first.</p>}

      {p.shown !== "confirmed" && !p.inConflict && <p className="mt-2"><span className="text-soft">Ask:</span> {question}</p>}

      {p.shown !== "confirmed" && !p.inConflict && (
        <Answer
          {...answering}
          id={p.id}
          options={p.options}
          optionsLabel="Options for the client"
          onSave={(answer) => onPatch({ answer })}
        />
      )}
      {!editing && (
        <More label={p.text}>
          <button className="btn-text" aria-label={`Edit point: ${p.text}`} onClick={() => { setText(p.text); setEditing(true); }}>Edit</button>
          {p.answer ? (
            <button className="btn-text" aria-label={`Remove answer: ${p.text}`} onClick={() => onPatch({ answer: undefined })}>Remove answer</button>
          ) : p.status === "confirmed" && !p.inConflict ? (
            <button className="btn-text" aria-label={`Mark unclear: ${p.text}`} onClick={() => onPatch({ status: "unclear" })}>Mark unclear</button>
          ) : null}
          <button className="btn-text" aria-label={`Not needed: ${p.text}`} onClick={() => onPatch({ removed: true }, "Point removed.")}>Not needed</button>
        </More>
      )}
    </li>
  );
}

/** The less common actions, tucked away. Opens with Enter or Space and closes with Escape. */
function More({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div
      ref={box}
      className="mt-1"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <button ref={toggle} type="button" className="btn-text" aria-expanded={open} aria-label={`More for: ${label}`} onClick={() => setOpen(!open)}>
        More {open ? "▴" : "▾"}
      </button>
      {open && <div className="flex flex-wrap gap-1 rounded-md border border-line bg-white p-1">{children}</div>}
    </div>
  );
}

function Quotes({ quotes, onShow }: { quotes: Quote[]; onShow?: () => void }) {
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
      <p>{quotes.map((q, i) => <span key={i}>{i > 0 && ", "}“{q.text}”</span>)}</p>
      {onShow && <button className="btn-text" aria-label={`Show in message: ${quotes[0].text}`} onClick={onShow}>Show in message</button>}
    </div>
  );
}

const OPEN_ENDED = /^(another|other|something|like a)\b/i;

/** Meaning Check: suggests options, but nothing is confirmed until the client's answer is saved. */
function Answer({ id, options, optionsLabel, onSave, extra, open, onOpen }: Answering & { id: string; options: string[]; optionsLabel?: string; onSave: (answer: string) => void; extra?: React.ReactNode }) {
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="mt-1" data-answer>
      {optionsLabel && options.length > 0 && !open && <p className="text-sm"><span className="text-soft">{optionsLabel}:</span> {options.join(" / ")}</p>}
      {!open ? (
        <div className="flex flex-wrap items-center gap-2">
          <button data-open-answer className="btn btn-line mt-2 min-h-10 text-sm" onClick={() => onOpen(true)}>Add client&apos;s answer</button>
          {extra}
        </div>
      ) : (
        <form
          className="mt-2 bg-wash p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) onSave(value.trim());
          }}
        >
          <label htmlFor={`answer-${id}`} className="font-semibold">What did the client say?</label>
          {options.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {options.map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={value === o}
                  className="min-h-10 rounded-md border border-[#8a8a94] bg-white px-3 text-left text-sm aria-pressed:border-2 aria-pressed:border-ink aria-pressed:bg-marker aria-pressed:font-semibold"
                  onClick={() => {
                    setValue(OPEN_ENDED.test(o) ? "" : o);
                    input.current?.focus();
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          <input
            id={`answer-${id}`}
            ref={input}
            autoFocus
            className="field mt-2"
            maxLength={300}
            placeholder="Type the client's answer"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <button className="btn btn-dark" disabled={!value.trim()}>Save answer</button>
            <button type="button" className="btn btn-line" onClick={() => { onOpen(false); setValue(""); }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
