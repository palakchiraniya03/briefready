import { describe, expect, it } from "vitest";
import { deliverableText } from "@/lib/brief";
import { blankReview, buildReview } from "@/lib/checker";
import { parseModelOutput, type ModelOutput } from "@/lib/model-output";
import { KEY_DECISIONS } from "@/lib/types";
import { SAMPLES } from "../samples";

const point = (over: Partial<ModelOutput["points"][number]>) => ({
  category: "features" as const, clarity: "clear" as const, text: "Point", quotes: [], question: "", options: [], ...over,
});
const output = (over: Partial<ModelOutput>): ModelOutput => ({
  isProjectRequest: true, points: [], gaps: [], conflicts: [], deliverables: [], ...over,
});

describe("labels are decided in code", () => {
  it("never confirms a point without a matching quote", () => {
    const r = buildReview("Need a site with a menu", output({
      points: [
        point({ text: "Has a menu", quotes: ["a menu"] }),
        point({ text: "Online ordering", quotes: ["order online"] }),
        point({ text: "One good quote, one invented", quotes: ["a menu", "with prices"] }),
      ],
    }));
    expect(r.points.slice(0, 3).map((p) => [p.status, p.flag])).toEqual([
      ["confirmed", undefined], ["unclear", "quote"], ["unclear", "quote"],
    ]);
  });

  it("drops a point with no quote, so a key decision is reported as Missing", () => {
    const r = buildReview("Need a site with a menu", output({
      points: [
        point({ category: "deadline", text: "Invented date", quotes: [] }),
        point({ category: "design", text: "Invented style", quotes: ["  "] }),
      ],
    }));
    expect(r.points.map((p) => p.text)).not.toContain("Invented date");
    expect(r.points.filter((p) => p.category === "deadline")).toMatchObject([{ status: "missing" }]);
    expect(r.points.filter((p) => p.category === "design")).toEqual([]);
  });

  it.each([
    "you handle the design",
    "you will do the design",
    "You'll take care of the design.",
    "you handle the design, hosting and domain setup.",
    "we will do the website design",
  ])("drops a design point that only says who designs: “%s”", (said) => {
    const r = buildReview(`For this site, ${said}`, output({ points: [point({ category: "design", clarity: "vague", quotes: [said] })] }));
    expect(r.points.filter((p) => p.category === "design")).toEqual([]);
  });

  it.each([
    "modern design",
    "you handle the design, make it colourful",
    "you will do the design in blue",
    "you handle the design, something rustic",
    "I want a simple design",
  ])("keeps a design point that asks for a style: “%s”", (said) => {
    const r = buildReview(`For this site, ${said}`, output({ points: [point({ category: "design", clarity: "vague", quotes: [said] })] }));
    expect(r.points.filter((p) => p.category === "design")).toHaveLength(1);
  });

  it("keeps a who-designs sentence filed as a responsibility", () => {
    const r = buildReview("you handle the design", output({ points: [point({ category: "responsibilities", quotes: ["you handle the design"] })] }));
    expect(r.points[0]).toMatchObject({ category: "responsibilities", status: "confirmed" });
  });

  it.each([["quickly", "unclear"], ["ASAP", "unclear"], ["jaldi", "unclear"], ["quickly, by 15 March", "confirmed"], ["by Friday", "confirmed"]])(
    "deadline “%s” is %s even if the model calls it clear",
    (said, status) => {
      const r = buildReview(`Need a site ${said}`, output({ points: [point({ category: "deadline", quotes: [said] })] }));
      expect(r.points[0].status).toBe(status);
      expect(r.points[0].options).toEqual(["Within 1 week", "Within 1 month", "Another date"]);
    },
  );

  it("treats a lone style word as unclear", () => {
    const r = buildReview("A modern site", output({ points: [point({ category: "design", quotes: ["modern"] })] }));
    expect(r.points[0]).toMatchObject({ status: "unclear", flag: "vague" });
    expect(r.points[0].options.length).toBeGreaterThan(1);
  });

  it("reports every key decision nobody mentioned", () => {
    const r = buildReview("Need a site with a menu", output({ points: [point({ quotes: ["a menu"] })] }));
    expect(r.points.filter((p) => p.status === "missing").map((p) => p.category)).toEqual(KEY_DECISIONS.filter((k) => k !== "features"));
  });

  it("keeps a conflict only when both quotes come from different places", () => {
    const text = SAMPLES[1].text;
    const base = { category: "pages" as const, text: "Pages", question: "" };
    const r = buildReview(text, output({
      conflicts: [
        { ...base, quoteA: "just one page", quoteB: "separate pages for menu and orders" },
        { ...base, quoteA: "just one page", quoteB: "Just one page" },
      ],
    }));
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0].question).toContain("separate pages for menu and orders");
  });

  it("writes To be confirmed for deliverable details the message does not support", () => {
    const r = buildReview("Need a menu page", output({
      deliverables: [
        { title: "Menu page", detail: "Visitors can view the menu", quote: "menu page", toConfirm: [{ category: "content", text: "Photos and prices" }] },
        { title: "Blog", detail: "Weekly posts", quote: "a weekly blog", toConfirm: [] },
      ],
    }));
    expect(r.deliverables.map((d) => deliverableText(r, d))).toEqual([
      "Visitors can view the menu. Photos and prices: To be confirmed.", "To be confirmed.",
    ]);
  });
});

it("the blank brief opens every key decision", () => {
  expect(blankReview("").points.map((p) => p.category)).toEqual(["project", ...KEY_DECISIONS]);
});

describe("parseModelOutput", () => {
  it("rejects anything that is not the expected object", () => {
    for (const bad of [null, "text", [], {}, { isProjectRequest: true }, { isProjectRequest: true, points: [] }]) {
      expect(parseModelOutput(bad)).toBeNull();
    }
  });
  it("drops a malformed item and keeps the rest", () => {
    const parsed = parseModelOutput({ isProjectRequest: true, points: [point({ text: "Good" }), { text: 5 }], gaps: "no" });
    expect(parsed?.points.map((p) => p.text)).toEqual(["Good"]);
    expect(parsed?.gaps).toEqual([]);
  });
});
