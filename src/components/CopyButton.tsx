"use client";

import { useEffect, useState } from "react";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and pages without clipboard permission.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  }
}

export default function CopyButton({ text, label, disabled }: { text: string; label: string; disabled?: boolean }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (result !== "copied") return;
    const timer = setTimeout(() => setResult(null), 2500);
    return () => clearTimeout(timer);
  }, [result]);

  return (
    <div>
      <button className="btn btn-dark" disabled={disabled} onClick={async () => setResult((await copy(text)) ? "copied" : "failed")}>{label}</button>
      <span role="status" className="ml-3 font-semibold">{result === "copied" && "Copied"}</span>
      {result === "failed" && (
        <label className="mt-3 block">
          Your browser blocked copying. Select this text and copy it yourself.
          <textarea readOnly className="field mt-1 min-h-40" value={text} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
