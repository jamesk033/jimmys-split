"use client";
import { titleCase } from "@/lib/title-case";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { deleteWorkout, finishWorkout, saveExercise, saveTabOrder, saveWorkout, setWorkoutDay } from "@/app/actions/lift";
import { WARMUPS, groupSets, switchDaySets, isDone, setsDone, shouldGoUp, volume, warmupWeight, type Best } from "@/lib/lift";
import { longDate } from "@/lib/time";
import { hasTick, kindLabel, kindTab, toggleTick, type ChecklistLabels, type LiftImage, type Warmup, type ChecklistItem, type ChecklistKind, type Exercise, type SessionWithSets, type SetRow, type Units, type WorkoutDay } from "@/lib/types";
import { fmtBig, fmtWeight, fromUnit, stepFor, toUnit } from "@/lib/units";
import { IconCheck, IconPlus, IconTrophy, IconX } from "./icons";
import { ConfirmDelete } from "./confirm-delete";
import { Gallery } from "./gallery";
import { WorkoutShare } from "./share-cards";
import { ShareLink } from "./share-link";
import { NumField } from "./num-field";
import { StopwatchPanel } from "./stopwatch-panel";
import { clearWatches, clock, workSeconds } from "@/lib/stopwatch";
import { AddBox } from "./add-box";
import { SaveBadge, useAutosave } from "./use-autosave";
import { Sortable, moveItem } from "./reorder";
import { Badge, Button, Card, Empty, Input, Label, PageHeader, Progress, Textarea, buttonClass, cx } from "./ui";

type Tab = "pre" | "workout" | "post" | "refuel";

type Group = ReturnType<typeof groupSets>[number];

/** Change an exercise mid-workout: details save to your exercise list; swap and remove only touch this workout. */
function EditPanel({ g, ex, onSaved, onRename, onRemove, preview }: { g: Group; ex?: Exercise; onSaved: (e: Exercise) => void; onRename: (name: string, target: string) => void; onRemove: () => void; preview: boolean }) {
  const [v, setV] = useState({ name: ex?.name ?? g.name, muscle: ex?.muscle ?? "", equipment: ex?.equipment ?? "", reps: ex?.reps ?? g.target, note: ex?.note ?? "", alternative: ex?.alternative ?? "" });
  const name = v.name.trim() || g.name;
  // Saves to the exercise list on its own (exercises from the split only).
  const save = useAutosave(ex ? { id: ex.id, muscle: v.muscle, name, equipment: v.equipment, sets: ex.sets, reps: v.reps, weight_lb: ex.weight_lb, note: v.note, alternative: v.alternative } : null, saveExercise, { enabled: !!ex && !preview });
  const update = (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch };
    setV(next);
    if (ex) {
      onSaved({ ...ex, ...next, name: next.name.trim() || ex.name });
      onRename(next.name.trim() || g.name, next.reps);
    }
  };
  return (
    <div className="mb-3 grid gap-2 rounded-xl border border-accent/40 bg-bg p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2 grid min-w-0 gap-1 text-[12px] text-muted">
          Exercise
          <Input
            value={v.name}
            onChange={(e) => update({ name: e.target.value })}
            // A one-off exercise is renamed when you leave the box, so the card doesn't jump while typing.
            onBlur={() => !ex && onRename(name, v.reps)}
            maxLength={120}
          />
        </label>
        {ex && (
          <>
            <label className="grid min-w-0 gap-1 text-[12px] text-muted">
              Muscle
              <Input value={v.muscle} onChange={(e) => update({ muscle: e.target.value })} maxLength={60} />
            </label>
            <label className="grid min-w-0 gap-1 text-[12px] text-muted">
              Equipment
              <Input value={v.equipment} onChange={(e) => update({ equipment: e.target.value })} maxLength={120} />
            </label>
          </>
        )}
        <label className="grid min-w-0 gap-1 text-[12px] text-muted">
          Rep range
          <Input value={v.reps} onChange={(e) => update({ reps: e.target.value })} onBlur={() => !ex && onRename(name, v.reps)} maxLength={20} placeholder="4-8" />
        </label>
        {ex && (
          <label className="grid min-w-0 gap-1 text-[12px] text-muted">
            Alternative
            <Input value={v.alternative} onChange={(e) => update({ alternative: e.target.value })} maxLength={200} />
          </label>
        )}
        {ex && (
          <label className="col-span-2 grid min-w-0 gap-1 text-[12px] text-muted">
            Notes
            <Textarea value={v.note} onChange={(e) => update({ note: e.target.value })} maxLength={500} className="min-h-16" />
          </label>
        )}
      </div>
      {ex && (save.state !== "idle" ? <SaveBadge state={save.state} error={save.error} /> : <p className="text-[12px] text-muted">Saves on its own to your exercise list, so every day that uses it updates.</p>)}
      <div className="flex flex-wrap gap-2">
        {!preview && (
          <ConfirmDelete label="Remove from this workout" confirmText="Remove?" onConfirm={onRemove} className="min-h-11 border border-loss/40 px-3">
            Remove from this workout
          </ConfirmDelete>
        )}
      </div>
    </div>
  );
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

function Checklist({ items, done, onToggle, empty }: { items: ChecklistItem[]; done: string[]; onToggle: (body: string) => void; empty: string }) {
  if (!items.length)
    return (
      <Empty title="Nothing on this list yet">
        <Link href="/notes" className="text-accent">
          {empty}
        </Link>
      </Empty>
    );
  return (
    <ul className="grid gap-2">
      {items.map((i) => {
        const on = hasTick(done, i.body);
        return (
          <li key={i.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onToggle(i.body)}
              className={cx("flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 text-left text-[16px] transition", on ? "border-win/40 bg-win/10 text-ink" : "border-line bg-bg hover:border-accent/50")}
            >
              <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-lg border", on ? "border-win bg-win text-black" : "border-line")}>{on && <IconCheck width={18} height={18} />}</span>
              <span className={cx(on && "text-muted line-through decoration-muted/60")}>{titleCase(i.body)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function WorkoutEditor({
  session,
  split,
  checklist,
  units,
  prs = [],
  justFinished = false,
  nextName,
  preview = false,
  tabOrder = [],
  labels = {},
  openTimer = false,
  days = [],
  share,
  images = [],
  userId,
}: {
  session: SessionWithSets;
  /** The exercise list (for notes and next-time weights). */
  split: Exercise[];
  checklist: ChecklistItem[];
  units: Units;
  prs?: Best[];
  justFinished?: boolean;
  /** Next day in the rotation, shown after finishing. */
  nextName?: string;
  preview?: boolean;
  /** Your order for the tabs (saved in Settings data); empty = Pre-lift, Workout, Post-lift, Refuel. */
  tabOrder?: string[];
  /** Checklist names from the Checklists page. */
  labels?: ChecklistLabels;
  /** Just started from the dumbbell: pop the stopwatch open so the workout timer is one tap away. */
  openTimer?: boolean;
  /** The split's days, to switch the workout in progress to another one. */
  days?: WorkoutDay[];
  /** Finished workouts: username for the picture, and whether the Discord channel is set up. */
  share?: { handle: string; discord: boolean };
  /** This workout's photos; the first goes on the share picture. */
  images?: LiftImage[];
  /** Needed to upload photos (each user has their own storage folder). */
  userId?: string;
}) {
  const router = useRouter();
  const live = session.status === "active";
  const [sets, setSets] = useState<SetRow[]>(session.sets);
  const [dayId, setDayId] = useState(session.day_id);
  const [dayName, setDayName] = useState(session.day_name);
  const dayRow = useRef<HTMLDivElement>(null);
  const [pre, setPre] = useState(session.pre_done);
  const [post, setPost] = useState(session.post_done);
  const [refuel, setRefuel] = useState(session.refuel_done);
  const [bodyweight, setBodyweight] = useState<number | null>(session.bodyweight_lb);
  const [notes, setNotes] = useState(session.notes);
  const [warmups, setWarmups] = useState<Record<string, Warmup[]>>(session.warmups ?? {});
  /** Exercises switched to their alternative today: position -> what to switch back to. */
  const [swapped, setSwapped] = useState<Record<number, { name: string; exercise_id: string | null; target: string; weights: (number | null)[] }>>({});
  const [date, setDate] = useState(session.date);
  /** Only weights you touch are sent, so an old workout never overwrites newer split weights. */
  const [next, setNext] = useState<Record<string, number | null>>({});
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const [exList, setExList] = useState(split);
  const [photos, setPhotos] = useState(images);
  const [editing, setEditing] = useState<string | null>(null);

  const items = (k: ChecklistKind) => checklist.filter((c) => c.kind === k).sort((a, b) => a.position - b.position);
  const preItems = items("pre");
  const postItems = items("post");
  const refuelItems = items("refuel");
  const count = (list: ChecklistItem[], done: string[]) => list.filter((i) => hasTick(done, i.body)).length;

  const DEFAULT_ORDER: Tab[] = ["pre", "workout", "post", "refuel"];
  const [order, setOrder] = useState<Tab[]>(() => (tabOrder.length === 4 && DEFAULT_ORDER.every((k) => tabOrder.includes(k)) ? (tabOrder as Tab[]) : DEFAULT_ORDER));
  const [reordering, setReordering] = useState(false);
  const [orderErr, setOrderErr] = useState("");
  const [tab, setTab] = useState<Tab>(() => {
    if (setsDone(session.sets) || !live) return "workout";
    const first = order[0];
    if (first === "pre" && !(preItems.length && count(preItems, session.pre_done) < preItems.length)) return "workout";
    return first;
  });
  const moveTab = (from: number, to: number) => {
    const next = moveItem(order, from, to);
    if (next === order) return;
    setOrder(next);
    if (!preview)
      saveTabOrder(next)
        .then((r) => setOrderErr(r.ok ? "" : r.error))
        .catch(() => setOrderErr("Couldn't save. Check your connection."));
  };

  const payload = useMemo(
    () => ({ id: session.id, date, pre_done: pre, post_done: post, refuel_done: refuel, bodyweight_lb: bodyweight, notes, sets, next, warmups }),
    [session.id, date, pre, post, refuel, bodyweight, notes, sets, next, warmups],
  );
  const save = useAutosave(payload, saveWorkout, { enabled: !preview });

  const groups = groupSets(sets);
  const doneCount = setsDone(sets);
  const splitById = new Map(exList.map((e) => [e.id, e]));
  const inGroup = (g: Group, s: SetRow) => s.position === g.position && s.name === g.name;
  const step = stepFor(units);

  const toggle = (list: string[], set: (v: string[]) => void, body: string) => set(toggleTick(list, body));

  const patchSet = (id: string, patch: Partial<SetRow>) =>
    setSets((all) => {
      const target = all.find((s) => s.id === id);
      if (!target) return all;
      return all.map((s) => {
        if (s.id === id) return { ...s, ...patch };
        // A new weight carries down to the later, unchecked sets of the same exercise that had the old weight.
        if ("weight_lb" in patch && s.position === target.position && s.name === target.name && s.set_no > target.set_no && !isDone(s) && s.weight_lb === target.weight_lb) return { ...s, weight_lb: patch.weight_lb ?? null };
        return s;
      });
    });

  const addSet = (g: Group) => {
    const last = g.sets[g.sets.length - 1];
    setSets((all) => [...all, { ...last, id: newId(), set_no: last.set_no + 1, done: false }]);
  };
  const removeSet = (id: string) =>
    setSets((all) => {
      const gone = all.find((s) => s.id === id);
      if (!gone) return all;
      return all.filter((s) => s.id !== id).map((s) => (s.position === gone.position && s.name === gone.name && s.set_no > gone.set_no ? { ...s, set_no: s.set_no - 1 } : s));
    });
  const addExercise = (raw: string) => {
    const name = raw.trim();
    if (!name) return;
    const pos = Math.max(-1, ...sets.map((s) => s.position)) + 1;
    setSets((all) => [...all, ...[1].map((n) => ({ id: newId(), session_id: session.id, exercise_id: null, name, target_reps: "", position: pos, set_no: n, weight_lb: null, reps: null, done: false }))]);
  };

  const nextWeight = (exId: string) => (exId in next ? next[exId] : (splitById.get(exId)?.weight_lb ?? null));

  // Keep the current day in view in the day row.
  useEffect(() => {
    const el = dayRow.current?.querySelector<HTMLElement>("[data-on]");
    if (el && dayRow.current) dayRow.current.scrollLeft = el.offsetLeft - dayRow.current.offsetLeft - 16;
  }, [dayId]);

  /** Switch the workout in progress to another day: logged exercises stay, the new day's exercises follow. */
  const switchDay = (d: WorkoutDay) => {
    if (d.id === dayId || preview) return;
    const { sets: nextSets, moved } = switchDaySets(sets, d, exList, session.id, newId);
    setSets(nextSets);
    setWarmups((w) => {
      const out: Record<string, Warmup[]> = {};
      for (const [from, to] of moved) if (w[String(from)]) out[String(to)] = w[String(from)];
      return out;
    });
    setSwapped({});
    setEditing(null);
    setDayId(d.id);
    setDayName(d.name);
    void setWorkoutDay(session.id, d.id).then((res) => {
      if (!res.ok) setMsg(res.error);
    });
  };

  const warmupOf = (pos: number, i: number): Warmup => warmups[String(pos)]?.[i] ?? { weight_lb: null, reps: null };
  const patchWarmup = (pos: number, i: number, patch: Partial<Warmup>) =>
    setWarmups((w) => {
      const list = [0, 1].map((j) => w[String(pos)]?.[j] ?? { weight_lb: null, reps: null });
      list[i] = { ...list[i], ...patch };
      return { ...w, [String(pos)]: list };
    });

  /** Today only: switch an exercise to its alternative (its own weight if it's in your list), or back. */
  const switchToAlt = (g: Group, alt: string) => {
    const altEx = exList.find((e) => e.name.trim().toLowerCase() === alt.trim().toLowerCase());
    setSwapped((m) => ({ ...m, [g.position]: { name: g.name, exercise_id: g.exerciseId, target: g.target, weights: g.sets.map((s) => s.weight_lb) } }));
    setSets((all) => all.map((s) => (inGroup(g, s) ? { ...s, name: titleCase(alt).slice(0, 120), exercise_id: altEx?.id ?? null, target_reps: altEx?.reps ?? s.target_reps, weight_lb: isDone(s) ? s.weight_lb : (altEx?.weight_lb ?? null) } : s)));
    setWarmups((w) => ({ ...w, [String(g.position)]: [] }));
  };
  const switchBack = (g: Group) => {
    const o = swapped[g.position];
    if (!o) return;
    setSets((all) => {
      let i = 0;
      return all.map((s) => (inGroup(g, s) ? { ...s, name: o.name, exercise_id: o.exercise_id, target_reps: o.target, weight_lb: isDone(s) ? s.weight_lb : (o.weights[i++] ?? o.weights[0] ?? null) } : s));
    });
    setSwapped((m) => {
      const n = { ...m };
      delete n[g.position];
      return n;
    });
    setWarmups((w) => ({ ...w, [String(g.position)]: [] }));
  };

  const finish = () =>
    start(async () => {
      setMsg("");
      await save.flush();
      const res = await finishWorkout(session.id, workSeconds(session.id));
      if (!res.ok) return setMsg(res.error);
      clearWatches(session.id);
      router.push(`/history/${session.id}?done=1`);
      router.refresh();
    });

  const remove = async () => {
    const res = await deleteWorkout(session.id);
    if (!res.ok) return setMsg(res.error);
    router.push("/history");
    router.refresh();
  };

  const TABS: [Tab, string, string][] = [
    ["pre", kindTab(labels, "pre"), `${count(preItems, pre)}/${preItems.length}`],
    ["workout", "Workout", `${doneCount}/${sets.length}`],
    ["post", kindTab(labels, "post"), `${count(postItems, post)}/${postItems.length}`],
    ["refuel", kindTab(labels, "refuel"), `${count(refuelItems, refuel)}/${refuelItems.length}`],
  ];

  return (
    <div className="grid gap-4">
      {live && <StopwatchPanel sessionId={session.id} autoOpen={openTimer} />}
      <PageHeader
        eyebrow={live ? "Workout in progress" : longDate(date)}
        title={titleCase(dayName || "Workout")}
        sub={`${doneCount} of ${sets.length} sets done · ${fmtBig(volume(sets), units)} moved`}
        action={!preview && <SaveBadge state={save.state} error={save.error} />}
      />

      {live && days.length > 1 && (
        <div ref={dayRow} role="radiogroup" aria-label="Which workout" className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4 pb-1 lg:mx-0 lg:scroll-px-0 lg:px-0">
          {days.map((d, i) => {
            const on = d.id === dayId;
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={on}
                data-on={on || undefined}
                disabled={preview}
                onClick={() => switchDay(d)}
                className={cx("grid w-36 shrink-0 snap-start gap-0.5 rounded-xl border p-3 text-left", on ? "border-accent bg-accent/15" : "border-line bg-panel hover:border-accent/50")}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Day {i + 1}</span>
                <span className={cx("truncate text-[15px] font-semibold", on && "text-accent")}>{titleCase(d.name)}</span>
                <span className="text-[12px] text-muted">{d.exerciseIds.length} {d.exerciseIds.length === 1 ? "exercise" : "exercises"}</span>
              </button>
            );
          })}
        </div>
      )}

      {justFinished && (
        <Card className="border-win/40 bg-win/5">
          <div className="text-[20px] font-bold text-win">Workout done. Rest up.</div>
          {nextName && <p className="mt-1 text-[14px] text-muted">Next up is {titleCase(nextName)} whenever you&apos;re ready.</p>}
        </Card>
      )}

      {prs.length > 0 && (
        <Card title="New PRs" action={<IconTrophy className="text-amber-300" />}>
          <ul className="grid gap-1.5">
            {prs.map((p) => (
              <li key={p.name} className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{p.name}</span>
                <span className="text-[14px] text-muted">
                  {fmtWeight(p.weight, units)} x {p.reps} · est. max <span className="font-semibold text-amber-300">{fmtWeight(p.e1rm, units)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Progress value={sets.length ? doneCount / sets.length : 0} tone={doneCount === sets.length && sets.length ? "win" : "accent"} label="Sets done" />

      <div data-guest-ok className="flex items-stretch gap-1">
      <div role="tablist" aria-label="Workout parts" className="grid min-w-0 flex-1 grid-cols-4 gap-1 rounded-xl border border-line bg-panel p-1">
        {order.map((k) => TABS.find((t) => t[0] === k)!).map(([k, label, c]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cx("grid min-h-12 place-items-center content-center rounded-lg text-[13px] sm:text-[14px]", tab === k ? "bg-accent font-semibold text-accent-ink" : "text-muted hover:text-ink")}
          >
            {label}
            <span className={cx("text-[11px] tabular-nums", tab === k ? "text-accent-ink/80" : "text-muted")}>{c}</span>
          </button>
        ))}
      </div>
        <button
          type="button"
          aria-pressed={reordering}
          aria-label="Reorder tabs"
          title="Reorder tabs"
          onClick={() => setReordering((x) => !x)}
          className={cx("grid w-10 shrink-0 place-items-center rounded-xl border border-line text-[17px]", reordering ? "bg-accent text-accent-ink" : "bg-panel text-muted hover:text-ink")}
        >
          ⇅
        </button>
      </div>

      {reordering && (
        <div data-guest-ok className="rounded-2xl border border-accent/50 bg-panel p-3">
          <p className="mb-2 text-[13px] text-muted">Drag the grip to put the tabs in your order. Saves on its own; tap ⇅ to close.</p>
          <Sortable
            items={order}
            keyOf={(k) => k}
            label="tab"
            className="gap-1.5"
            itemClassName="flex items-center gap-1 rounded-xl border border-line bg-bg pl-1 pr-3 text-[15px] font-semibold"
            onMove={moveTab}
            render={(k, grip) => (
              <>
                {grip}
                <span className="flex-1 py-2.5">{TABS.find((t) => t[0] === k)![1]}</span>
              </>
            )}
          />
          {orderErr && <p className="mt-2 text-[13px] text-loss">{orderErr}</p>}
        </div>
      )}

      {tab === "pre" && (
        <Card title={kindLabel(labels, "pre")}>
          <Checklist items={preItems} done={pre} onToggle={(b) => toggle(pre, setPre, b)} empty="Add your pre-lift checklist in Checklists" />
        </Card>
      )}

      {tab === "workout" && (
        <div className="grid gap-3">
          {!live && session.duration_sec ? (
            <Card>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-semibold uppercase tracking-wide text-muted">Workout duration</span>
                <span className="num text-[24px] font-bold tabular-nums">{clock(session.duration_sec * 1000)}</span>
              </div>
            </Card>
          ) : null}
          {!groups.length && <Empty title="No exercises in this workout">Add one below, or set up your split first.</Empty>}
          {groups.map((g) => {
            const ex = g.exerciseId ? splitById.get(g.exerciseId) : undefined;
            const all = g.sets.every(isDone);
            const hit = g.sets.find((s) => isDone(s) && shouldGoUp(g.target, s.reps));
            return (
              <Card key={g.key} className={cx(all && "border-win/40")}>
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {ex?.muscle && <div className="text-[12px] font-semibold uppercase tracking-wide text-accent">{ex.muscle}</div>}
                    <h2 className="text-[17px] font-semibold">{titleCase(g.name)}</h2>
                    <div className="text-[13px] text-muted">
                      2 warmups + {g.sets.length} working {g.sets.length === 1 ? "set" : "sets"}
                      {g.target ? ` x ${g.target}` : ""}
                    </div>
                    {ex?.equipment && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {ex.equipment.split(",").map((q) => (
                          <Badge key={q}>{q.trim()}</Badge>
                        ))}
                      </div>
                    )}
                    {ex?.note && <p className="mt-1.5 text-[13px] leading-snug text-ink/80">{ex.note}</p>}
                    {swapped[g.position] ? (
                      <button type="button" onClick={() => switchBack(g)} className="mt-1.5 inline-flex min-h-9 items-center rounded-lg border border-accent/50 bg-accent/10 px-3 text-[13px] font-semibold text-accent">
                        Back to {titleCase(swapped[g.position].name)}
                      </button>
                    ) : (
                      ex?.alternative && (
                        <button type="button" onClick={() => switchToAlt(g, ex.alternative)} className="mt-1.5 inline-flex min-h-9 items-center rounded-lg border border-line px-3 text-left text-[13px] text-muted hover:text-ink">
                          Use alt: {titleCase(ex.alternative)}
                        </button>
                      )
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {all && <Badge tone="win">Done</Badge>}
                    <button type="button" onClick={() => setEditing(editing === g.key ? null : g.key)} className="min-h-9 rounded-lg border border-line px-3 text-[13px] text-muted hover:text-ink">
                      {editing === g.key ? "Close" : "Edit"}
                    </button>
                  </div>
                </div>
                {editing === g.key && (
                  <EditPanel
                    g={g}
                    ex={ex}
                    preview={preview}
                    onSaved={(e) => setExList((l) => l.map((x) => (x.id === e.id ? e : x)))}
                    onRename={(name, target) => setSets((all) => all.map((s) => (inGroup(g, s) ? { ...s, name, target_reps: target } : s)))}
                    onRemove={() => {
                      setSets((all) => all.filter((s) => !inGroup(g, s)));
                      setEditing(null);
                    }}
                  />
                )}

                <div className="grid grid-cols-[2.75rem_1fr_1fr_2.75rem] items-center gap-2 px-0.5 pb-1 text-[11px] uppercase tracking-wide text-muted">
                  <span>Set</span>
                  <span className="text-center">{units}</span>
                  <span className="text-center">Reps</span>
                  <span />
                </div>
                <ul className="grid gap-2">
                  {WARMUPS.map((w, i) => {
                    const work = g.sets[0]?.weight_lb ?? null;
                    const rec = warmupWeight(work, w.pct);
                    const cur = warmupOf(g.position, i);
                    const done = (cur.reps ?? 0) > 0;
                    return (
                      <li key={`w${i}`} className="grid grid-cols-[2.75rem_1fr_1fr_2.75rem] items-center gap-2">
                        <span className={cx("grid h-11 w-11 place-items-center rounded-xl text-center leading-none", done ? "text-win" : "text-muted")} aria-label={`Warmup set ${i + 1}${done ? ", logged" : ""}`}>
                          <span className="text-[13px] font-semibold">W{i + 1}</span>
                          <span className="text-[10px]">{Math.round(w.pct * 100)}%</span>
                        </span>
                        <NumField label={`Warmup set ${i + 1} weight in ${units}`} value={toUnit(cur.weight_lb ?? rec, units)} onChange={(v) => patchWarmup(g.position, i, { weight_lb: v === null ? null : fromUnit(v, units) })} placeholder={rec === null ? "0" : String(toUnit(rec, units))} className={cx(cur.weight_lb === null && "text-ink/70", done && "border-win/30")} />
                        <NumField label={`Warmup set ${i + 1} reps`} decimals={false} value={cur.reps} onChange={(v) => patchWarmup(g.position, i, { reps: v })} placeholder={String(w.reps)} className={cx(done && "border-win/30")} />
                        <span className="text-center text-[11px] leading-tight text-muted">{w.reps} reps</span>
                      </li>
                    );
                  })}
                  {g.sets.map((s) => {
                    const done = isDone(s);
                    return (
                    <li key={s.id} className="grid grid-cols-[2.75rem_1fr_1fr_2.75rem] items-center gap-2">
                      {/* Set number, not a checkbox: typing reps is what logs the set. */}
                      <span className={cx("grid h-11 w-11 place-items-center rounded-xl text-[15px] font-semibold tabular-nums", done ? "text-win" : "text-muted")} aria-label={`Set ${s.set_no}${done ? ", logged" : ""}`}>
                        {s.set_no}
                      </span>
                      <NumField label={`Set ${s.set_no} weight in ${units}`} value={toUnit(s.weight_lb, units)} onChange={(v) => patchSet(s.id, { weight_lb: fromUnit(v, units) })} placeholder="0" className={cx(done && "border-win/30")} />
                      <NumField label={`Set ${s.set_no} reps`} decimals={false} value={s.reps} onChange={(v) => patchSet(s.id, { reps: v, done: v !== null && v > 0 })} placeholder={g.target || "0"} className={cx(done && "border-win/30")} />
                      <ConfirmDelete label={`Remove set ${s.set_no}`} confirmText="Sure?" className="min-h-11 w-full px-0 text-[11px]" onConfirm={() => removeSet(s.id)}>
                        <IconX width={18} height={18} />
                      </ConfirmDelete>
                    </li>
                    );
                  })}
                </ul>

                {hit && (
                  <p className="mt-3 rounded-lg bg-win/10 px-3 py-2 text-[13px] font-semibold text-win">
                    Hit {hit.reps} reps. Go up next time.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <button type="button" onClick={() => addSet(g)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[14px] font-semibold text-accent">
                    <IconPlus width={18} height={18} /> Set
                  </button>
                  {g.exerciseId && ex && (
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-muted">Next time</span>
                      <button type="button" aria-label={`Lower next weight by ${step} ${units}`} onClick={() => setNext((n) => ({ ...n, [ex.id]: fromUnit(Math.max(0, (toUnit(nextWeight(ex.id), units) ?? 0) - step), units) }))} className="grid h-11 w-10 place-items-center rounded-lg border border-line text-[18px] text-muted hover:text-ink">
                        −
                      </button>
                      <NumField label={`${g.name} weight next time in ${units}`} value={toUnit(nextWeight(ex.id), units)} onChange={(v) => setNext((n) => ({ ...n, [ex.id]: fromUnit(v, units) }))} className="w-20" placeholder="0" />
                      <button type="button" aria-label={`Raise next weight by ${step} ${units}`} onClick={() => setNext((n) => ({ ...n, [ex.id]: fromUnit((toUnit(nextWeight(ex.id), units) ?? 0) + step, units) }))} className="grid h-11 w-10 place-items-center rounded-lg border border-line text-[18px] text-muted hover:text-ink">
                        +
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}

          <Card>
            <p className="mb-1.5 text-[14px] font-medium">Add an exercise to this workout only</p>
            <AddBox label="Add an exercise to this workout only" maxLength={80} placeholder="e.g. Face pulls" onAdd={addExercise} />
            <p className="mt-2 text-[12px] text-muted">
              To change it for every workout, edit your{" "}
              <Link href="/split" className="text-accent">
                split
              </Link>
              .
            </p>
          </Card>
        </div>
      )}

      {tab === "post" && (
        <>
          <Card title={kindLabel(labels, "post")}>
            <Checklist items={postItems} done={post} onToggle={(b) => toggle(post, setPost, b)} empty="Add your post-lift checklist in Checklists" />
          </Card>
          <Card title="After the workout">
            <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
              <div>
                <Label htmlFor="bw">Bodyweight ({units})</Label>
                <NumField id="bw" label={`Bodyweight in ${units}`} value={toUnit(bodyweight, units)} onChange={(v) => setBodyweight(v && v > 0 ? fromUnit(v, units) : null)} placeholder="Optional" />
              </div>
              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} placeholder="How it felt, what to change next time" />
              </div>
              {!live && (
                <div>
                  <Label htmlFor="date">Date</Label>
                  <Input id="date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {tab === "refuel" && (
        <Card title={kindLabel(labels, "refuel")}>
          <Checklist items={refuelItems} done={refuel} onToggle={(b) => toggle(refuel, setRefuel, b)} empty="Add your refueling list in Checklists" />
        </Card>
      )}

      {userId && !preview ? (
        <Card title="Photos">
          <Gallery userId={userId} sessionId={session.id} images={images} onImages={setPhotos} compact />
        </Card>
      ) : (
        photos.length > 0 && (
          <Card title="Photos">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((p) => p.url && <img key={p.id} src={p.url} alt={p.caption || "Workout photo"} className="aspect-[4/5] w-full rounded-lg border border-line object-cover" />)}
            </div>
          </Card>
        )
      )}

      {msg && (
        <p role="alert" className="text-[14px] text-loss">
          {msg}
        </p>
      )}

      {live ? (
        <Button onClick={finish} disabled={pending || preview} className="min-h-12 w-full text-[16px]">
          {pending ? "Finishing…" : doneCount < sets.length ? `Finish workout (${sets.length - doneCount} sets left)` : "Finish workout"}
        </Button>
      ) : (
        <>
        {share && (
          <Card title="Share">
            <WorkoutShare
              filename={`${(session.day_name || "workout").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${date}.png`}
              photo={photos[0]?.url ?? null}
              discord={share.discord ? { title: `${titleCase(session.day_name || "Workout")} · ${longDate(date)}`, session: session.id, posted: !!session.discord_posted_at, auto: justFinished && !preview } : null}
              data={{
                dayName: titleCase(session.day_name || "Workout"),
                dateLabel: longDate(date),
                setsDone: doneCount,
                setsTotal: sets.length,
                volume: fmtBig(volume(sets), units),
                handle: share.handle,
                exercises: groups.map((g) => {
                  const top = [...g.sets].filter((x) => x.done && x.weight_lb !== null).sort((a, b) => (b.weight_lb ?? 0) - (a.weight_lb ?? 0))[0];
                  const ex = g.exerciseId ? splitById.get(g.exerciseId) : undefined;
                  return {
                    muscle: ex?.muscle ?? "",
                    name: titleCase(g.name),
                    top: top ? `${fmtWeight(top.weight_lb, units)} x ${top.reps ?? "?"}` : g.sets.some((x) => x.done) ? `${g.sets.find((x) => x.done)?.reps ?? "?"} reps` : "skipped",
                    pr: prs.some((p) => p.name.trim().toLowerCase() === g.name.trim().toLowerCase()),
                  };
                }),
              }}
            />
            <ShareLink id={session.id} initial={session.share_token ?? null} disabled={preview} />
          </Card>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Link href="/history" className={buttonClass("ghost")}>
            All workouts
          </Link>
          {!preview && (
            <ConfirmDelete label="Delete workout" onConfirm={remove} className="min-h-11 border border-loss/40 px-4">
              Delete workout
            </ConfirmDelete>
          )}
        </div>
        </>
      )}
    </div>
  );
}
