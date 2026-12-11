export type Units = "lb" | "kg";
export type ChecklistKind = "pre" | "post" | "refuel";

export const KIND_LABEL: Record<ChecklistKind, string> = { pre: "Pre-lift checklist", post: "Post-lift checklist", refuel: "Refueling" };
const KIND_TAB: Record<ChecklistKind, string> = { pre: "Pre-lift", post: "Post-lift", refuel: "Refuel" };
/** Checklist ticks match regardless of capital letters, so Title Case edits keep old ticks. */
const tickKey = (s: string) => s.trim().toLowerCase();
export const hasTick = (done: string[], body: string) => done.some((d) => tickKey(d) === tickKey(body));
export const toggleTick = (done: string[], body: string) => (hasTick(done, body) ? done.filter((d) => tickKey(d) !== tickKey(body)) : [...done, body]);
export type PageText = Partial<Record<"notes_title" | "notes_sub", string>>;
export const PAGE_TEXT_KEYS = ["notes_title", "notes_sub"] as const;
export function parsePageText(raw: unknown): PageText {
  const out: PageText = {};
  if (raw && typeof raw === "object")
    for (const k of PAGE_TEXT_KEYS) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === "string") out[k] = v.trim().slice(0, 200);
    }
  return out;
}
export type ChecklistLabels = Partial<Record<ChecklistKind, string>>;
/** A checklist's name: the user's own (Key notes) or the default. */
export const kindLabel = (labels: ChecklistLabels | undefined, k: ChecklistKind) => labels?.[k]?.trim() || KIND_LABEL[k];
/** The workout tab's name: the user's own name, or the short default. */
export const kindTab = (labels: ChecklistLabels | undefined, k: ChecklistKind) => labels?.[k]?.trim() || KIND_TAB[k];
export function parseLabels(raw: unknown): ChecklistLabels {
  const out: ChecklistLabels = {};
  if (raw && typeof raw === "object")
    for (const k of ["pre", "post", "refuel"] as const) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 60);
    }
  return out;
}

export interface LiftSettings {
  user_id: string;
  units: Units | null;
  timezone: string;
  /** How they started: copied Jimmy's split, or built their own. Null until they pick. */
  setup: "template" | "own" | null;
  /** Workout tab order, e.g. ["workout", "pre", "post", "refuel"]. Empty = default. */
  tab_order: string[];
  /** Sidebar page order (0007). Empty = default. */
  nav_order: string[];
  /** Checklist names (0008). Empty = default. */
  checklist_labels: ChecklistLabels;
  /** Page header wording (0009), e.g. { notes_title, notes_sub }. A missing key = the default; "" hides a sub line. */
  page_text: PageText;
}

/** One lift in the exercise list. Weight lives here so it carries across every day that uses it. */
export interface Exercise {
  id: string;
  muscle: string;
  name: string;
  equipment: string;
  sets: number;
  reps: string;
  weight_lb: number | null;
  note: string;
  alternative: string;
  position: number;
}

/** A workout day in the rotation (e.g. "A Upper 1") and its exercises in order. */
export interface WorkoutDay {
  id: string;
  name: string;
  position: number;
  exerciseIds: string[];
}

export interface ChecklistItem {
  id: string;
  kind: ChecklistKind;
  body: string;
  position: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  position: number;
}

export interface SetRow {
  id: string;
  session_id: string;
  exercise_id: string | null;
  name: string;
  target_reps: string;
  position: number;
  set_no: number;
  weight_lb: number | null;
  reps: number | null;
  done: boolean;
}

export interface Session {
  id: string;
  date: string;
  day_id: string | null;
  day_name: string;
  rest: boolean;
  status: "active" | "done";
  pre_done: string[];
  post_done: string[];
  refuel_done: string[];
  bodyweight_lb: number | null;
  notes: string;
  started_at: string;
  finished_at: string | null;
  /** Set when the workout picture went to the Discord channel (0005). */
  discord_posted_at?: string | null;
  /** Workout duration in seconds from the Stopwatch, saved on Finish (0011). */
  duration_sec?: number | null;
  /** Warmup sets per exercise position (0010). weight_lb null = used the recommended weight. */
  warmups?: Record<string, Warmup[]>;
  /** Public read-only link /l/<token>, null = off (0007). */
  share_token?: string | null;
}

export interface Warmup {
  weight_lb: number | null;
  reps: number | null;
}
export function parseWarmups(raw: unknown): Record<string, Warmup[]> {
  const out: Record<string, Warmup[]> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(v)) continue;
    out[k] = v.slice(0, 2).map((w) => ({ weight_lb: num((w as Warmup)?.weight_lb), reps: num((w as Warmup)?.reps) }));
  }
  return out;
}

export interface SessionWithSets extends Session {
  sets: SetRow[];
}

/** Lower days get the green color, everything else purple. */
export const isLower = (dayName: string) => /lower|leg/i.test(dayName);

/** "A Upper 1" -> "AU1" for tight spots like the calendar. */
export function shortDay(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return name.slice(0, 4);
  return words.map((w) => (/^\d+$/.test(w) ? w : w[0].toUpperCase())).join("");
}

export const exerciseLabel = (e: Pick<Exercise, "muscle" | "name">) => (e.muscle ? `${e.muscle} · ${e.name}` : e.name);

const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export function normalizeExercise(r: Record<string, unknown>): Exercise {
  return {
    id: String(r.id),
    muscle: String(r.muscle ?? ""),
    name: String(r.name ?? ""),
    equipment: String(r.equipment ?? ""),
    sets: Number(r.sets ?? 1),
    reps: String(r.reps ?? ""),
    weight_lb: num(r.weight_lb),
    note: String(r.note ?? ""),
    alternative: String(r.alternative ?? ""),
    position: Number(r.position ?? 0),
  };
}

export function normalizeSet(r: Record<string, unknown>): SetRow {
  return {
    id: String(r.id),
    session_id: String(r.session_id),
    exercise_id: r.exercise_id ? String(r.exercise_id) : null,
    name: String(r.name ?? ""),
    target_reps: String(r.target_reps ?? ""),
    position: Number(r.position ?? 0),
    set_no: Number(r.set_no ?? 1),
    weight_lb: num(r.weight_lb),
    reps: num(r.reps),
    // Reps typed = done. There's no tick box.
    done: (num(r.reps) ?? 0) > 0,
  };
}

export function normalizeSession(r: Record<string, unknown>): Session {
  return {
    id: String(r.id),
    date: String(r.date),
    day_id: r.day_id ? String(r.day_id) : null,
    day_name: String(r.day_name ?? ""),
    rest: Boolean(r.rest),
    status: r.status === "done" ? "done" : "active",
    pre_done: (r.pre_done as string[]) ?? [],
    post_done: (r.post_done as string[]) ?? [],
    refuel_done: (r.refuel_done as string[]) ?? [],
    bodyweight_lb: num(r.bodyweight_lb),
    notes: String(r.notes ?? ""),
    started_at: String(r.started_at ?? ""),
    finished_at: r.finished_at ? String(r.finished_at) : null,
    discord_posted_at: r.discord_posted_at ? String(r.discord_posted_at) : null,
    share_token: r.share_token ? String(r.share_token) : null,
    warmups: parseWarmups(r.warmups),
    duration_sec: num(r.duration_sec),
  };
}

/** A photo on a workout. `url` is a short-lived signed link. */
export interface LiftImage {
  id: string;
  session_id: string;
  storage_path: string;
  caption: string;
  position: number;
  url?: string;
}
