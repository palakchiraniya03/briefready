/** Accuracy rules for the sample requests. Returns what is wrong; an empty list is a pass. */
export type Seen = { status: string; category: string; text: string; quotes: string[] };

export function accuracyProblems(name: string, points: Seen[], deliverableTitles: string[]): string[] {
  const problems: string[] = [];
  const quoting = (category: string, pattern: RegExp) =>
    points.some((p) => p.category === category && p.quotes.some((q) => pattern.test(q)));

  // Never the same page, feature or deliverable twice.
  const listed = [...points.filter((p) => p.category === "pages" || p.category === "features").map((p) => `${p.category}: ${p.text}`), ...deliverableTitles];
  const keys = listed.map((t) => t.toLowerCase().replace(/[.\s]+$/, ""));
  for (const t of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) problems.push(`listed twice: ${t}`);
  const once = (category: string, words: string[]) => {
    for (const word of words) {
      const n = points.filter((p) => p.category === category && p.status !== "missing" && new RegExp(`\\b${word}`, "i").test(p.text)).length;
      if (n > 1) problems.push(`${category} "${word}" listed ${n} times`);
    }
  };

  // A point the model cannot quote is either dropped or a fixed Missing entry.
  for (const p of points) if (p.status !== "missing" && !p.quotes.length) problems.push(`${p.category} point without a quote: ${p.text}`);

  if (name === "detailed") {
    for (const category of ["content", "responsibilities"]) {
      if (!quoting(category, /photos and text/i)) problems.push(`"photos and text" not under ${category}`);
    }
    if (!quoting("responsibilities", /handle the design/i)) problems.push(`"you handle the design" not under responsibilities`);
    if (quoting("design", /handle the design/i)) problems.push(`"you handle the design" reported as design style`);
    once("pages", ["home", "gallery", "about", "contact"]);
  }
  if (name === "contradictory") {
    once("pages", ["menu", "order"]);
    once("features", ["order", "upi"]);
  }
  return problems;
}
