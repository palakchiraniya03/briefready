"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-24">
      <h1 className="text-3xl font-bold">Something went wrong on this page</h1>
      <p className="mt-3">Your work is saved in this browser. Try loading the page again.</p>
      <button className="btn btn-dark mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
