"use client";

import { briefFields, briefText, deliverableText, fieldText, suggestField } from "@/lib/brief";
import { CATEGORY_LABELS, type Category, type Deliverable, type Review } from "@/lib/types";
import CopyButton from "./CopyButton";
import type { Change } from "./ReviewScreen";

export default function BriefPanel({ review, onChange, onCopied }: { review: Review; onChange: Change; onCopied: () => void }) {
  const setField = (c: Category, value: string | undefined) => {
    const briefEdits = { ...review.briefEdits };
    if (value === undefined || value === suggestField(review, c)) delete briefEdits[c];
    else briefEdits[c] = value;
    onChange({ ...review, briefEdits });
  };
  const setItem = (id: string, patch: Partial<Deliverable>) =>
    onChange({ ...review, deliverables: review.deliverables.map((d) => (d.id === id ? { ...d, ...patch } : d)) });

  return (
    <section id="brief" aria-labelledby="brief-title" className="min-w-0 scroll-mt-28">
      <h2 id="brief-title" className="text-xl font-bold">Your brief</h2>
      <p className="mt-1 text-sm text-soft">Change anything. Open points say “To be confirmed” until you add the client&apos;s answer.</p>

      <div className="mt-4 grid gap-4">
        {briefFields(review).map((c) => (
          <div key={c}>
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3">
              <label htmlFor={`brief-${c}`} className="font-semibold">{CATEGORY_LABELS[c]}</label>
              {review.briefEdits[c] !== undefined && (
                <button className="btn-text min-h-7" aria-label={`Use suggested text for ${CATEGORY_LABELS[c]}`} onClick={() => setField(c, undefined)}>
                  Edited by you. Use suggested text
                </button>
              )}
            </div>
            <textarea
              id={`brief-${c}`}
              className="field grow-text mt-1 resize-y"
              rows={Math.min(8, fieldText(review, c).split("\n").length)}
              maxLength={2000}
              value={fieldText(review, c)}
              onChange={(e) => setField(c, e.target.value)}
            />
          </div>
        ))}
      </div>

      <h3 className="mt-8 text-lg font-bold">Things to hand over</h3>
      {review.deliverables.length === 0 && <p className="mt-1 text-soft">Nothing listed yet. Add each thing you will give the client, such as “Menu page”.</p>}
      <ul className="mt-2">
        {review.deliverables.map((d, i) => (
          <li key={d.id} className="border-b border-line py-3">
            <input aria-label={`Deliverable ${i + 1} name`} className="field font-semibold" maxLength={120} placeholder="Name, for example: Menu page" value={d.title} onChange={(e) => setItem(d.id, { title: e.target.value })} />
            <textarea aria-label={`Deliverable ${i + 1} details`} className="field grow-text mt-2 resize-y" rows={2} maxLength={1000} placeholder="What it must do, and what is to be confirmed" value={deliverableText(review, d)} onChange={(e) => setItem(d.id, { detail: e.target.value, open: [], unverified: false })} />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5 accent-ink" checked={d.agreed} onChange={(e) => setItem(d.id, { agreed: e.target.checked })} />
                Agreed with client
              </label>
              <button className="btn-text" aria-label={`Remove deliverable: ${d.title || i + 1}`} onClick={() => onChange({ ...review, deliverables: review.deliverables.filter((x) => x.id !== d.id) }, "Deliverable removed.")}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <button
        className="btn btn-line mt-3"
        onClick={() => onChange({ ...review, deliverables: [...review.deliverables, { id: `u${crypto.randomUUID()}`, title: "", detail: "", agreed: false }] })}
      >
        Add item
      </button>

      <div className="mt-6"><CopyButton text={briefText(review)} label="Copy brief" onCopied={onCopied} /></div>
    </section>
  );
}
