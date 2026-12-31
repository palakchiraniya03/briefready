import { activeConflicts, viewPoints } from "@/lib/brief";
import type { Review } from "@/lib/types";

type Mark = { id: string; kind: "confirmed" | "unclear" | "conflict"; from: number; to: number };

const COLOUR = { confirmed: "bg-yes", unclear: "bg-vague", conflict: "bg-clash" };
const RANK = { confirmed: 0, unclear: 1, conflict: 2 };

/** Splits the message at every quote edge, so overlapping quotes still show correctly. */
function segments(review: Review) {
  const marks: Mark[] = [];
  for (const p of viewPoints(review)) {
    for (const q of p.quotes) {
      if (q.span) marks.push({ id: p.id, kind: p.shown === "confirmed" ? "confirmed" : "unclear", from: q.span[0], to: q.span[1] });
    }
  }
  for (const c of activeConflicts(review)) {
    for (const q of c.quotes) if (q.span) marks.push({ id: c.id, kind: "conflict", from: q.span[0], to: q.span[1] });
  }
  const edges = [...new Set([0, review.request.length, ...marks.flatMap((m) => [m.from, m.to])])].sort((a, b) => a - b);
  return edges.slice(0, -1).map((from, i) => {
    const here = marks.filter((m) => m.from <= from && m.to >= edges[i + 1]);
    const top = here.sort((a, b) => RANK[b.kind] - RANK[a.kind])[0];
    return { from, text: review.request.slice(from, edges[i + 1]), kind: top?.kind, ids: here.map((m) => m.id) };
  });
}

export default function MessagePanel({ review, selected }: { review: Review; selected: string | null }) {
  return (
    <section id="message" aria-labelledby="message-title" className="bg-wash p-4 sm:p-5 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto">
      <h2 id="message-title" className="text-xl font-bold">Client&apos;s message</h2>
      {review.request ? (
        <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">
          {segments(review).map((s) => {
            if (!s.kind) return <span key={s.from}>{s.text}</span>;
            const active = selected !== null && s.ids.includes(selected);
            return (
              <mark
                key={s.from}
                data-active={active}
                className={`${COLOUR[s.kind]} text-ink ${active ? "underline decoration-2 underline-offset-4 outline-2 outline-ink" : ""}`}
              >
                {s.text}
              </mark>
            );
          })}
        </p>
      ) : (
        <p className="mt-3 text-soft">No message was pasted. Use “Edit message” to add one.</p>
      )}
      {review.source !== "template" && (
        <p className="mt-4 flex flex-wrap gap-2 text-sm">
          <span className="tag bg-yes">Confirmed</span>
          <span className="tag bg-vague">Unclear</span>
          {activeConflicts(review).length > 0 && <span className="tag bg-clash">Possible conflict</span>}
        </p>
      )}
    </section>
  );
}
