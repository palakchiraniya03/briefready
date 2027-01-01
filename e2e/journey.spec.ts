import { expect, test, type Page } from "@playwright/test";

// Each test gets its own address, so the per-address limit does not mix them up.
let n = 0;
test.beforeEach(async ({ page }, info) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.workerIndex}.${info.retry}.${++n}` });
  await page.goto("/");
});

const box = (page: Page) => page.getByLabel("Client's message");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
async function review(page: Page, text: string) {
  await box(page).fill(text);
  await page.getByRole("button", { name: /Review message|Try again/ }).click();
}
// The Windows clipboard turns line breaks into CRLF, so compare with plain newlines.
const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("main journey: review, answer, edit, copy, refresh, and again", async ({ page }) => {
  await noSideScroll(page);
  await page.getByRole("button", { name: "Bakery, very short" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(heading(page)).toHaveText("Not ready to start: 5 key decisions open");
  await noSideScroll(page);

  // Meaning Check: choosing an option is not enough, the answer has to be saved.
  const deadline = page.getByRole("listitem").filter({ hasText: "Within 1 week / Within 1 month" }).first();
  await deadline.getByRole("button", { name: "Add client's answer" }).click();
  await page.getByRole("button", { name: "Within 1 month" }).click();
  await expect(heading(page)).toContainText("5 key decisions");
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(heading(page)).toHaveText("Not ready to start: 4 key decisions open");
  await expect(page.getByLabel("Deadline", { exact: true })).toHaveValue("Delivery date: Within 1 month");

  await page.getByLabel("Pages", { exact: true }).fill("Home and Menu");
  await page.locator("#brief").getByRole("button", { name: "Copy brief" }).click();
  await expect(page.locator("#brief").getByText("Copied")).toBeVisible();
  expect(await clipboard(page)).toContain("Pages:\nHome and Menu");
  await page.locator("#questions").getByRole("button", { name: "Copy questions" }).click();
  await expect.poll(() => clipboard(page)).toContain("1. ");

  await page.reload();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("Home and Menu");
  await expect(heading(page)).toContainText("4 key decisions");

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(box(page)).toHaveValue("");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("Home and Menu");
  await page.getByRole("button", { name: "Edit message" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(heading(page)).toHaveText("Not ready to start: 5 key decisions open");
});

test("conflicts, verified quotes and highlighting", async ({ page }) => {
  await page.getByRole("button", { name: "Café, contradicts itself" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByText("Quote not verified, needs review")).toBeVisible();
  await expect(page.getByLabel(/Question 1 \(possible conflict\)/)).toHaveValue("Do you want one page or separate pages?");
  await page.getByRole("button", { name: "Show in message: Just one page" }).first().click();
  await expect(page.locator("mark[data-active=true]")).toHaveText(["Just one page", "separate pages for menu and orders"]);
  await expect(page.locator("mark[data-active=true]").first()).toBeInViewport();

  await page.getByRole("button", { name: "Not a conflict" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("One page");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Add client's answer" }).first().click();
  await page.getByLabel("What did the client say?").fill("Three pages");
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("Three pages");
});

test("after copying the questions, both ways lead to the first answer box", async ({ page }) => {
  await review(page, "Need a website for my bakery, quickly. People should see the menu");
  await expect(page.getByRole("heading", { name: "What we found" })).toBeVisible();
  await expect(page.getByText("Got a reply?")).toBeVisible();
  const input = page.getByLabel("What did the client say?");

  // The button under Copy questions, by keyboard.
  await page.getByRole("button", { name: "Add the client's answers" }).focus();
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport();
  await page.keyboard.type("Within 1 month");

  // Pressing it again goes back to the box that is already open, keeping what was typed.
  await page.getByRole("button", { name: "Add the client's answers" }).click();
  await expect(input).toHaveCount(1);
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport();
  await expect(input).toHaveValue("Within 1 month");
  await noSideScroll(page);
});

test("a possible conflict is answered before any open point", async ({ page }) => {
  await page.getByRole("button", { name: "Café, contradicts itself" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await page.getByRole("button", { name: "Add the client's answers" }).click();
  const conflict = page.getByRole("listitem").filter({ hasText: "One page or several pages" }).first();
  await expect(conflict.getByLabel("What did the client say?")).toBeFocused();
  await expect(conflict.getByLabel("What did the client say?")).toBeInViewport();
});

const guide = (page: Page) => page.locator("#guide");
const stepBar = (page: Page) => page.getByRole("navigation", { name: "Steps" });
const answerBox = (page: Page) => page.getByLabel("What did the client say?");
const currentStep = async (page: Page, name: string) => {
  await expect(stepBar(page).locator("[aria-current=step]")).toContainText(name);
  await expect(stepBar(page).locator("[aria-current=step]")).toContainText("You are here");
};
const oneBlackButton = (page: Page, name: string) => expect(page.locator(".btn-dark:visible")).toHaveText([name]);

/** Answers everything with the main button, checking the count goes down each time. */
async function answerEverything(page: Page) {
  const count = async () => Number((await guide(page).innerText()).match(/(\d+) left/)![1]);
  for (let left = await count(); left > 0; left--) {
    await expect(guide(page)).toContainText(`${left} left.`);
    await oneBlackButton(page, "Add next answer");
    await guide(page).getByRole("button", { name: "Add next answer" }).click();
    await expect(answerBox(page)).toBeFocused();
    await expect(answerBox(page)).toBeInViewport();
    await oneBlackButton(page, "Save answer");
    await page.keyboard.type("Agreed");
    await page.keyboard.press("Enter");
    await expect(answerBox(page)).toHaveCount(0);
  }
}

async function fourSteps(page: Page) {
  await currentStep(page, "Ask the client");
  await expect(guide(page)).toContainText("These things are not clear yet. Send these questions to your client.");
  await oneBlackButton(page, "Copy questions");
  await noSideScroll(page);

  await guide(page).getByRole("button", { name: "Copy questions" }).click();
  await expect.poll(() => clipboard(page)).toContain("1. ");
  await currentStep(page, "Add their answers");
  await expect(guide(page)).toContainText("Questions copied");
  await expect(guide(page)).toContainText("When your client replies, add each answer here.");

  await page.reload();
  await currentStep(page, "Add their answers");
  await answerEverything(page);

  await currentStep(page, "Copy the brief");
  await expect(guide(page)).toContainText("Everything is decided. Your brief is ready.");
  // The summary and the group count the same things.
  const confirmed = (await page.locator("#points h3").filter({ hasText: "Confirmed" }).innerText()).match(/\d+/)![0];
  await expect(page.getByText(`${confirmed} confirmed, 0 unclear`)).toBeVisible();
  await expect(heading(page)).toHaveText("Ready to start: no key decisions open");
  await oneBlackButton(page, "Copy brief");
  await guide(page).getByRole("button", { name: "Copy brief" }).click();
  await expect.poll(() => clipboard(page)).toContain("PROJECT BRIEF");
  await expect(stepBar(page).getByText("Done:")).toHaveCount(4);
  await noSideScroll(page);
  await page.reload();
  await currentStep(page, "Copy the brief");
}

test("four steps from message to finished brief", async ({ page }) => {
  await currentStep(page, "Paste message");
  await expect(stepBar(page).getByRole("button")).toHaveCount(0);
  await noSideScroll(page);
  await review(page, "Need a website for my bakery, quickly. People should see the menu");
  await fourSteps(page);
});

test("four steps with a blank brief", async ({ page }) => {
  await review(page, "QUOTA website please");
  await page.getByRole("button", { name: "Fill in a blank brief" }).click();
  await fourSteps(page);
});

test("four steps with a conflict, skipping ahead and back", async ({ page }) => {
  await page.getByRole("button", { name: "Café, contradicts itself" }).click();
  await page.getByRole("button", { name: "Review message" }).click();

  const details = page.getByLabel("Deliverable 1 details");
  await expect(details).toHaveValue("Customers can order online. Prices: To be confirmed.");

  // An unfinished brief can still be copied.
  await stepBar(page).getByRole("button", { name: /Copy the brief/ }).click();
  await expect(guide(page)).toContainText("Some things are still open. You can copy the brief as it is.");
  await guide(page).getByRole("button", { name: "Copy brief" }).click();
  await expect.poll(() => clipboard(page)).toContain("Not ready to start");
  await stepBar(page).getByRole("button", { name: /Add their answers/ }).click();

  // The conflict comes first.
  await guide(page).getByRole("button", { name: "Add next answer" }).click();
  const conflict = page.getByRole("listitem").filter({ hasText: "One page or several pages" }).first();
  await expect(conflict.getByLabel("What did the client say?")).toBeFocused();
  await conflict.getByRole("button", { name: "Cancel" }).click();

  await stepBar(page).getByRole("button", { name: /Ask the client/ }).click();
  await fourSteps(page);
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("Agreed");
  await expect(details).toHaveValue("Customers can order online.");

  // Start again from the compose screen: the steps lead back to the review.
  await page.getByRole("button", { name: "Edit message" }).click();
  await currentStep(page, "Paste message");
  await stepBar(page).getByRole("button", { name: /Add their answers/ }).click();
  await currentStep(page, "Add their answers");
  await expect(guide(page)).toContainText("There is nothing left to ask.");
  await oneBlackButton(page, "Copy brief");
});

test("confirmed points are tucked away, and More works by keyboard", async ({ page }) => {
  await review(page, "Need a website for my bakery, quickly. People should see the menu");
  const found = page.locator("#points");
  for (const line of ["The client said this, but it could mean different things.", "The client did not mention this.", "The client said this clearly, or you added their answer."]) {
    await expect(found.getByText(line)).toBeVisible();
  }
  await expect(found.getByText("Ask: When do you need it finished?")).toBeVisible();
  await expect(found.getByRole("button", { name: /^(Edit|Not needed|Mark unclear)/ })).toHaveCount(0);

  await expect(found.getByText("Visitors can see the menu")).toHaveCount(0);
  await found.getByRole("button", { name: "Show", exact: true }).click();
  await found.getByRole("button", { name: "Show in message: see the menu" }).click();
  await expect(page.locator("mark[data-active=true]")).toHaveText("see the menu");
  await expect(page.locator("mark[data-active=true]")).toBeInViewport();

  const more = found.getByRole("button", { name: "More for: Visitors can see the menu" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(found.getByRole("button", { name: "Edit point: Visitors can see the menu" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Space");
  await found.getByRole("button", { name: "Mark unclear: Visitors can see the menu" }).click();
  // It is now an open point, so it stays on screen with the confirmed ones hidden.
  await found.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(found.getByText("Visitors can see the menu")).toBeVisible();
});

test("Review message is on the first screen", async ({ page }, info) => {
  // A 1440x900 window leaves less than that for the page, once the browser's own bars are counted.
  if (info.project.name === "desktop") await page.setViewportSize({ width: 1440, height: 760 });
  await expect(page.getByRole("button", { name: "Review message" })).toBeInViewport({ ratio: 1 });
  await noSideScroll(page);
});

test("bad input gets a clear message", async ({ page }) => {
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByText("Paste the client's message first")).toBeVisible();
  await review(page, "hi");
  await expect(page.getByText("That is too short to review")).toBeVisible();
  await box(page).fill("a".repeat(6001));
  await expect(page.getByText("Shorten the message to continue")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review message" })).toBeDisabled();
  await review(page, "asdf asdf asdf asdf");
  await expect(page.getByText("does not look like a project request")).toBeVisible();
  await box(page).fill("Call me on 98765 43210 about a website");
  await page.getByRole("button", { name: "Remove them" }).click();
  await expect(box(page)).toHaveValue("Call me on [phone removed] about a website");
});

test("pasted markup is shown as text", async ({ page }) => {
  await review(page, "<img src=x onerror=alert(1)> website for my bakery, quickly, see the menu");
  await expect(page.locator("#message")).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.locator("#message img")).toHaveCount(0);
});

for (const [name, text] of [["over its limit", "QUOTA website please"], ["returning nonsense", "GARBAGE website please"]]) {
  test(`AI service ${name}: text is kept and the blank brief works`, async ({ page }) => {
    await review(page, text);
    await expect(page.getByText("Your message is still here")).toBeVisible();
    await expect(box(page)).toHaveValue(text);
    await page.getByRole("button", { name: "See a saved example" }).click();
    await expect(page.getByText("This is a saved example made by hand")).toBeVisible();
    await page.getByRole("button", { name: "Edit message" }).click();
    await expect(box(page)).toHaveValue(text);
    await page.getByRole("button", { name: "Review message" }).click();
    await page.getByRole("button", { name: "Fill in a blank brief" }).click();
    await expect(heading(page)).toHaveText("Not ready to start: 6 key decisions open");
    // Settle everything by hand.
    for (let left = 7; left > 0; left--) {
      await page.getByRole("button", { name: "Add client's answer" }).first().click();
      await page.getByLabel("What did the client say?").fill("Agreed");
      await page.getByRole("button", { name: "Save answer" }).click();
    }
    await expect(heading(page)).toHaveText("Ready to start: no key decisions open");
    await expect(page.getByText("No questions left")).toBeVisible();
  });
}

test("falls back to the next model", async ({ page }) => {
  await review(page, "FALLBACK website for my bakery, quickly, see the menu");
  await expect(heading(page)).toContainText("Not ready to start");
});

test("offline and cancel keep the message", async ({ page, context }) => {
  await review(page, "SLOW website for my bakery");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(box(page)).toHaveValue("SLOW website for my bakery");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByText("Could not reach BriefReady")).toBeVisible();
});

test("damaged saved data does not break the page", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("briefready:v1", '{"draft":"x","review":{"points":3},"view":"review"}'));
  await page.reload();
  await expect(heading(page)).toHaveText("Turn a client's message into a clear brief");
});

test("works with the keyboard only", async ({ page }) => {
  await expect(box(page)).toBeEnabled();
  await box(page).focus();
  await page.keyboard.type("Need a website for my bakery, quickly. People should see the menu");
  while (!(await page.getByRole("button", { name: "Review message" }).evaluate((b) => b === document.activeElement))) {
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Enter");
  await expect(heading(page)).toContainText("Not ready to start");
});

test("the server route rejects bad requests", async ({ request }) => {
  const headers = { "x-forwarded-for": `10.99.${Math.random()}` };
  for (const data of ["not json", "{}", '{"request":5}', '{"request":"   hi   "}']) {
    const res = await request.post("/api/analyze", { data: Buffer.from(data), headers });
    expect(res.status()).toBe(400);
  }
  expect((await request.post("/api/analyze", { data: { request: "x".repeat(50_000) }, headers })).status()).toBe(413);
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await request.post("/api/analyze", { data: { request: "website for my bakery" }, headers })).status());
  expect(codes.filter((c) => c === 429)).toHaveLength(2);
});
