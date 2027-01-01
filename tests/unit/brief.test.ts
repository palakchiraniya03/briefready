import { describe, expect, it } from "vitest";
import { briefText, openDecisions, questions, questionsText, readiness, suggestField, viewPoints } from "@/lib/brief";
import { blankReview, buildReview } from "@/lib/checker";
import { EXAMPLES, SAMPLE_OUTPUT } from "@/lib/examples";
import { hasContactDetails, maskContactDetails } from "@/lib/privacy";
import { parseState } from "@/lib/store";
import type { Review } from "@/lib/types";

const bakery = () => buildReview(EXAMPLES[0].text, SAMPLE_OUTPUT, "sample");
const cafe = () =>
  buildReview(EXAMPLES[1].text, {
    isProjectRequest: true, gaps: [], deliverables: [],
    points: [{ category: "pages", clarity: "clear", text: "One page", quotes: ["Just one page"], question: "", options: [] }],
    conflicts: [{ category: "pages", text: "One page or several", quoteA: "Just one page", quoteB: "separate pages for menu and orders", question: "Which?" }],
  });
const answerAll = (r: Review): Review => ({ ...r, points: r.points.map((p) => (p.status === "confirmed" ? p : { ...p, answer: "Yes" })) });

describe("Meaning Check", () => {
  it("keeps a vague deadline unclear until the client answers", () => {
    const r = bakery();
    expect(suggestField(r, "deadline")).toBe("Delivery date: To be confirmed (client said “quickly”)");
    expect(openDecisions(r)).toContain("deadline");
    const answered = { ...r, points: r.points.map((p) => (p.category === "deadline" ? { ...p, answer: "Within 1 month" } : p)) };
    expect(suggestField(answered, "deadline")).toBe("Delivery date: Within 1 month");
    expect(openDecisions(answered)).not.toContain("deadline");
  });
});

describe("Conflict Catcher", () => {
  it("does not leave a contradicted point confirmed", () => {
    expect(viewPoints(cafe())[0]).toMatchObject({ shown: "unclear", inConflict: true });
    expect(questions(cafe())[0].isConflict).toBe(true);
  });
  it("restores the point when the user dismisses the conflict", () => {
    const r = cafe();
    r.conflicts[0].dismissed = true;
    expect(viewPoints(r)[0].shown).toBe("confirmed");
    expect(openDecisions(r)).not.toContain("pages");
  });
  it("replaces the contradicted point with the client's answer", () => {
    const r = cafe();
    r.conflicts[0].answer = "Three pages";
    expect(suggestField(r, "pages")).toBe("Three pages");
    expect(openDecisions(r)).not.toContain("pages");
  });
});

describe("status", () => {
  it("counts open key decisions and becomes ready", () => {
    expect(readiness(bakery()).label).toBe("Not ready to start: 6 key decisions open");
    expect(readiness(answerAll(bakery())).label).toBe("Ready to start: no key decisions open");
  });
  it("treats a removed decision as not needed", () => {
    const r = blankReview("");
    r.points.forEach((p) => (p.removed = true));
    expect(readiness(r).ready).toBe(true);
    expect(suggestField(r, "pages")).toBe("Not needed");
  });
});

describe("copied text", () => {
  it("asks a short list, one per decision first", () => {
    const list = questions(bakery());
    expect(list.filter((q) => q.included)).toHaveLength(6);
    expect(new Set(list.slice(0, 6).map((q) => q.category)).size).toBe(6);
    expect(questionsText(bakery())).toContain("- Within 1 week\n   - Within 1 month\n   - Another date");
  });
  it("is empty when nothing is left to ask", () => {
    expect(questionsText(answerAll(bakery()))).toBe("");
  });
  it("uses the user's edits in the brief", () => {
    const r = { ...bakery(), briefEdits: { pages: "Home and Menu" } };
    expect(briefText(r)).toContain("Pages:\nHome and Menu");
    expect(briefText(r)).toContain("[ ] Menu page: Visitors can view the menu. Photos and prices: To be confirmed.");
  });
});

describe("deliverable details", () => {
  const answer = (r: Review, category: string): Review => ({ ...r, points: r.points.map((p) => (p.category === category ? { ...p, answer: "Yes" } : p)) });
  it("stop saying To be confirmed once their question is answered", () => {
    expect(briefText(answer(bakery(), "deadline"))).toContain("Photos and prices: To be confirmed.");
    expect(briefText(answer(bakery(), "content"))).toContain("[ ] Menu page: Visitors can view the menu.\n".trim());
    expect(briefText(answer(bakery(), "content"))).not.toContain("Photos and prices: To be confirmed.");
  });
  it("leave no To be confirmed in a finished brief", () => {
    expect(readiness(answerAll(bakery())).ready).toBe(true);
    expect(briefText(answerAll(bakery()))).not.toContain("To be confirmed");
  });
  const unfound = (): Review => buildReview("Need a menu page", {
    isProjectRequest: true, gaps: [], conflicts: [],
    points: [{ category: "project", clarity: "clear", text: "A menu page", quotes: ["menu page"], question: "", options: [] }],
    deliverables: [{ title: "Blog", detail: "Weekly posts", quote: "a weekly blog", toConfirm: [] }],
  });
  it("say To be confirmed for an unfound quote only while something is open", () => {
    expect(briefText(unfound())).toContain("[ ] Blog: To be confirmed.");
    const done = answerAll(unfound());
    expect(readiness(done).ready).toBe(true);
    expect(briefText(done).split("\n")).toContain("[ ] Blog");
    expect(briefText(done)).not.toContain("To be confirmed");
  });
  it("keep text typed into an item whose quote was not found", () => {
    const r = unfound();
    r.deliverables[0] = { ...r.deliverables[0], detail: "One post a month", open: [], unverified: false };
    expect(briefText(r)).toContain("[ ] Blog: One post a month");
    expect(briefText(answerAll(r))).toContain("[ ] Blog: One post a month");
  });
  it("keep the user's own wording", () => {
    const r = bakery();
    r.deliverables[0] = { ...r.deliverables[0], detail: "My text", open: [] };
    expect(briefText(r)).toContain("[ ] Menu page: My text");
  });
});

describe("saved work", () => {
  it("survives a round trip", () => {
    const state = { draft: "hi", review: bakery(), view: "review" as const };
    expect(parseState(JSON.stringify(state))).toEqual(state);
  });
  it("ignores damaged data", () => {
    for (const bad of [null, "", "{", "[]", '{"draft":1}', '{"draft":"","review":{},"view":"review"}']) {
      expect(parseState(bad).view).toBe("compose");
    }
  });
});

it("finds and masks contact details but not dates and prices", () => {
  const text = "Call +91 98765 43210 or a.b@mail.com. Budget 25,000, due 28 February 2027.";
  expect(maskContactDetails(text)).toBe("Call [phone removed] or [email removed]. Budget 25,000, due 28 February 2027.");
  expect(hasContactDetails("Budget 25,000 by 28/02/2027")).toBe(false);
});
