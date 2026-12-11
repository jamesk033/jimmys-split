/** One stopwatch: time banked so far plus when it was last started (null = paused). */
export interface Watch {
  acc: number;
  since: number | null;
}
export interface Watches {
  work: Watch;
  rest: Watch;
}
export const EMPTY: Watches = { work: { acc: 0, since: null }, rest: { acc: 0, since: null } };

export const elapsed = (w: Watch, now: number) => w.acc + (w.since === null ? 0 : Math.max(0, now - w.since));
export const startWatch = (w: Watch, now: number): Watch => (w.since === null ? { acc: w.acc, since: now } : w);
export const pauseWatch = (w: Watch, now: number): Watch => (w.since === null ? w : { acc: elapsed(w, now), since: null });
export const resetWatch = (): Watch => ({ acc: 0, since: null });

/** 75_000 -> "1:15", 3_725_000 -> "1:02:05". */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

// Saved per workout in this browser, so a reload or switching tabs keeps the time.
const key = (sessionId: string) => `stopwatch.${sessionId}`;
export function loadWatches(sessionId: string): Watches {
  try {
    const v = JSON.parse(localStorage.getItem(key(sessionId)) ?? "null") as Watches | null;
    if (v && typeof v.work?.acc === "number" && typeof v.rest?.acc === "number") return v;
  } catch {
    /* private mode */
  }
  return EMPTY;
}
export function saveWatches(sessionId: string, w: Watches) {
  try {
    localStorage.setItem(key(sessionId), JSON.stringify(w));
  } catch {
    /* private mode */
  }
}
export function clearWatches(sessionId: string) {
  try {
    localStorage.removeItem(key(sessionId));
  } catch {
    /* private mode */
  }
}
/** Workout duration in whole seconds for saving, or null if the watch was never started. */
export function workSeconds(sessionId: string, now = Date.now()): number | null {
  const w = loadWatches(sessionId).work;
  const ms = elapsed(w, now);
  return ms > 0 ? Math.min(86400, Math.round(ms / 1000)) : null;
}
