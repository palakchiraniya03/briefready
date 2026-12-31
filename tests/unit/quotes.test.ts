import { describe, expect, it } from "vitest";
import { findQuote, spansOverlap, verifyQuotes } from "@/lib/quotes";

const at = (request: string, quote: string) => {
  const span = findQuote(request, quote);
  return span && request.slice(...span);
};

describe("findQuote", () => {
  it("ignores case, spacing and apostrophes, and returns the original wording", () => {
    expect(at("I  don’t\nwant   Ads", "i don't want ads")).toBe("I  don’t\nwant   Ads");
    expect(at("dont want ads", "don't want ads")).toBe("dont want ads");
  });
  it("rejects invented, empty and punctuation-only quotes", () => {
    const text = "Need a website for my bakery";
    for (const q of ["online ordering", "", "   ", "...", '"']) expect(findQuote(text, q)).toBeNull();
  });
  it("matches whole words only", () => {
    expect(findQuote("Let's start on Monday", "art")).toBeNull();
    expect(findQuote("smart art", "art")).toEqual([6, 9]);
  });
  it("accepts quotes the model wrapped in quotation marks", () => {
    expect(at("see the menu please", "“see the menu”")).toBe("see the menu");
  });
  it("keeps positions right after emoji, Hindi text and wide characters", () => {
    expect(at("🎂🎂 mujhe website chahiye", "website chahiye")).toBe("website chahiye");
    expect(at("मुझे वेबसाइट चाहिए, जल्दी", "वेबसाइट चाहिए")).toBe("वेबसाइट चाहिए");
    expect(at("ﬁne, a menu", "a menu")).toBe("a menu");
  });
});

it("removes repeated quotes and keeps unverified ones visible", () => {
  expect(verifyQuotes("Need it Quickly", ["quickly", "QUICKLY", "by Friday"])).toEqual([
    { text: "Quickly", span: [8, 15] },
    { text: "by Friday", span: null },
  ]);
});

it("detects overlapping quotes", () => {
  const [a, b] = verifyQuotes("just one page is enough", ["just one page", "one page is"]);
  expect(spansOverlap(a, b)).toBe(true);
});
