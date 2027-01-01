import { useSyncExternalStore } from "react";
import { z } from "zod";
import { MAX_REQUEST, reviewSchema } from "./types";

const KEY = "briefready:v1";

/** Where the user is in the four steps. */
const progressSchema = z.object({
  step: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
  asked: z.boolean().optional(),
  copied: z.boolean().optional(),
});
export type Progress = z.infer<typeof progressSchema>;

const stateSchema = z.object({
  progress: progressSchema.optional(),
  draft: z.string().max(MAX_REQUEST * 2),
  review: reviewSchema.nullable(),
  view: z.enum(["compose", "review"]),
});
export type AppState = z.infer<typeof stateSchema>;

const EMPTY: AppState = { draft: "", review: null, view: "compose" };

let state: AppState | null = null;
let saveFailed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Damaged or outdated saved data is ignored instead of breaking the page. */
export function parseState(raw: string | null): AppState {
  if (!raw) return EMPTY;
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return EMPTY;
    return parsed.data.view === "review" && !parsed.data.review ? { ...parsed.data, view: "compose" } : parsed.data;
  } catch {
    return EMPTY;
  }
}

function read(): AppState {
  if (state) return state;
  try {
    state = parseState(localStorage.getItem(KEY));
  } catch {
    state = EMPTY;
  }
  return state;
}

export function setState(next: Partial<AppState>) {
  state = { ...read(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  notify();
}

export const getState = read;

function subscribe(listener: () => void) {
  // Follow changes made in another tab, so neither tab overwrites the other.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = parseState(e.key === null ? null : e.newValue);
    notify();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while rendering on the server, before saved work is known. */
export const useAppState = () => useSyncExternalStore<AppState | null>(subscribe, read, () => null);
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed, () => false);
