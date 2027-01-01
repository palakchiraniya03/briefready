/** Opens the first answer box in the Review column (conflicts come first), then focuses it. */
export function goToAnswer() {
  const slot = document.querySelector("#points [data-answer]");
  if (!slot) return;
  // Only there while the box is closed.
  slot.querySelector<HTMLButtonElement>("[data-open-answer]")?.click();
  requestAnimationFrame(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    slot.querySelector("input")?.focus({ preventScroll: true });
    slot.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  });
}
