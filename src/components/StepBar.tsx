export type Step = 2 | 3 | 4;

const STEPS = ["Paste message", "Ask the client", "Add their answers", "Copy the brief"];

type Props = { current: 1 | Step; done: (1 | Step)[]; onStep?: (step: Step) => void };

/** The four steps. The current one is marked in words as well as colour. */
export default function StepBar({ current, done, onStep }: Props) {
  return (
    <nav aria-label="Steps">
      <ol className="grid grid-cols-4 gap-1 sm:gap-2">
        {STEPS.map((label, i) => {
          const number = (i + 1) as 1 | Step;
          const here = number === current;
          const ticked = done.includes(number);
          const look = `flex h-full min-h-16 w-full flex-col items-center justify-center rounded-md border px-1 py-1 text-center text-xs leading-tight sm:text-sm ${
            here ? "border-2 border-ink bg-marker font-bold" : "border-line"
          }`;
          const inside = (
            <>
              <span className="font-bold">
                {ticked ? <><span aria-hidden="true">✓</span><span className="sr-only">Done:</span></> : number}
              </span>
              <span> {label}</span>
              {here && <span className="font-normal"> You are here</span>}
            </>
          );
          return (
            <li key={label} aria-current={here ? "step" : undefined}>
              {number !== 1 && onStep ? (
                <button type="button" className={`${look} hover:border-ink`} onClick={() => onStep(number)}>{inside}</button>
              ) : (
                <span className={look}>{inside}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
