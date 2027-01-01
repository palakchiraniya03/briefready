"use client";

import { useEffect, useRef } from "react";
import { EXAMPLES } from "@/lib/examples";
import { hasContactDetails, maskContactDetails } from "@/lib/privacy";
import { MAX_REQUEST } from "@/lib/types";

export type Problem = { message: string; canFallBack: boolean };

type Props = {
  draft: string;
  ready: boolean;
  busy: boolean;
  problem: Problem | null;
  hasReview: boolean;
  onDraft: (text: string) => void;
  onAnalyse: () => void;
  onCancel: () => void;
  onBack: () => void;
  onTemplate: () => void;
  onSample: () => void;
};

export default function Compose(p: Props) {
  const box = useRef<HTMLTextAreaElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const tooLong = p.draft.trim().length > MAX_REQUEST;

  useEffect(() => {
    if (p.problem) alert.current?.scrollIntoView({ block: "nearest" });
  }, [p.problem]);

  return (
    <div className="mx-auto grid max-w-[1180px] gap-x-14 gap-y-10 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:py-6">
      <section className="flex flex-col">
        <h1 className="text-2xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl">Turn a client&apos;s message into a clear brief</h1>
        <p className="max-w-[60ch] text-soft max-sm:order-last max-sm:mt-6 sm:mt-3 sm:text-lg">
          Paste the request you received. BriefReady shows what is confirmed, unclear or missing, and writes the questions to ask before you quote.
        </p>

        <form
          className="mt-3 sm:mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            p.onAnalyse();
          }}
        >
          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            <span className="col-span-2 text-sm font-semibold">Try an example:</span>
            {EXAMPLES.map((e) => (
              <button
                key={e.name}
                type="button"
                disabled={!p.ready || p.busy}
                className="min-h-9 rounded-md border border-line px-2.5 text-sm leading-tight hover:border-ink"
                onClick={() => p.onDraft(e.text)}
              >
                {e.name}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4">
            <label htmlFor="request" className="text-lg font-bold">Client&apos;s message</label>
            <p id="request-count" className={`text-sm ${tooLong ? "font-semibold text-[#b3123f]" : "text-soft"}`}>
              {p.draft.trim().length.toLocaleString("en")} of {MAX_REQUEST.toLocaleString("en")} characters
              {tooLong && ". Shorten the message to continue."}
            </p>
          </div>
          <textarea
            id="request"
            ref={box}
            className="field mt-1 min-h-28 resize-y text-lg sm:min-h-32"
            placeholder="Paste a WhatsApp message or email here"
            value={p.draft}
            disabled={!p.ready || p.busy}
            aria-invalid={tooLong || (!!p.problem && !p.problem.canFallBack)}
            aria-describedby="request-count request-privacy"
            onChange={(e) => p.onDraft(e.target.value.slice(0, MAX_REQUEST * 2))}
          />
          <p id="request-privacy" className="mt-2 text-sm leading-snug text-soft">
            <strong className="text-ink">Before you continue:</strong> remove personal details, passwords and anything confidential. Your text goes to Google&apos;s Gemini AI, and Google or the host may log or keep it. Our server does not store it. Your work is saved only in this browser.
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-dark min-h-12 px-6 text-lg" disabled={!p.ready || p.busy || tooLong}>
              {p.busy ? "Reviewing the message…" : p.problem?.canFallBack ? "Try again" : "Review message"}
            </button>
            {p.busy && <button type="button" className="btn btn-line" onClick={p.onCancel}>Cancel</button>}
            {p.hasReview && !p.busy && <button type="button" className="btn btn-line" onClick={p.onBack}>Back to current review</button>}
          </div>
          {!p.busy && hasContactDetails(p.draft) && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 bg-vague px-3 py-2">
              This message seems to contain a phone number or email address.
              <button type="button" className="btn-text" onClick={() => p.onDraft(maskContactDetails(p.draft))}>Remove them</button>
            </p>
          )}

          <div ref={alert} role="alert">
            {p.problem && (
              <div className="mt-4 bg-gap px-4 py-3">
                <p className="font-semibold">{p.problem.message}</p>
                {p.problem.canFallBack && (
                  <>
                    <p className="mt-1">Your message is still here. You can try again, or continue without AI:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="btn btn-line" onClick={p.onTemplate}>Fill in a blank brief</button>
                      <button type="button" className="btn btn-line" onClick={p.onSample}>See a saved example</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div role="status">
            {p.busy && (
              <div className="working mt-4 overflow-hidden">
                <p className="pb-2">Finding clear points, vague words and gaps, then checking every quote. This can take up to 30 seconds.</p>
              </div>
            )}
          </div>
          {p.hasReview && !p.busy && <p className="mt-3 text-sm text-soft">Reviewing again replaces your current review and any edits to it.</p>}
        </form>
      </section>

      <section aria-labelledby="how" className="self-start bg-wash p-5 sm:p-7">
        <h2 id="how" className="text-2xl font-bold">How it reads a message</h2>
        <p className="mt-4 text-2xl leading-relaxed">
          “Need a <mark className="bg-vague px-1">modern</mark> website for my bakery, <mark className="bg-vague px-1">quickly</mark> please. People should be able to <mark className="bg-yes px-1">see the menu</mark>.”
        </p>
        <dl className="mt-6 grid gap-4">
          <div>
            <dt><span className="tag bg-yes">Confirmed</span></dt>
            <dd className="mt-1">Visitors can see the menu. The client said so, and the quote was checked.</dd>
          </div>
          <div>
            <dt><span className="tag bg-vague">Unclear</span></dt>
            <dd className="mt-1">“Quickly” could mean a week or a month. You get options to send the client.</dd>
          </div>
          <div>
            <dt><span className="tag bg-gap">Missing</span></dt>
            <dd className="mt-1">Nobody said who sends the photos and prices, so that becomes a question.</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
