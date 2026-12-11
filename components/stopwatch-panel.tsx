"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EMPTY, clock, elapsed, loadWatches, pauseWatch, resetWatch, saveWatches, startWatch, type Watches } from "@/lib/stopwatch";
import { IconX } from "./icons";
import { cx } from "./ui";

interface Box {
  x: number;
  y: number;
  w: number;
}
const BOX_KEY = "stopwatch.box";
const DEFAULT_BOX = (): Box => {
  const w = Math.min(320, window.innerWidth - 16);
  return { x: window.innerWidth - w - 16, y: Math.max(16, window.innerHeight - 380), w };
};
const clamp = (b: Box): Box => {
  const w = Math.max(240, Math.min(b.w, window.innerWidth - 8));
  return { w, x: Math.max(4, Math.min(b.x, window.innerWidth - w - 4)), y: Math.max(4, Math.min(b.y, window.innerHeight - 48)) };
};

type PipApi = { requestWindow: (o: { width: number; height: number }) => Promise<Window> };
const pipApi = (): PipApi | null => (typeof window !== "undefined" && "documentPictureInPicture" in window ? (window as unknown as { documentPictureInPicture: PipApi }).documentPictureInPicture : null);

const LABELS = { work: "Workout duration", rest: "Rest duration" } as const;

/**
 * Stopwatch pop-up on the workout logging screen (owner asked, Dec 2026; built like the journal's Live News panel):
 * "Workout duration" and "Rest duration". Drags by its bar, minimizes, closes to a corner button, and Pin keeps it
 * on top of other apps (Edge/Chrome on a computer). Times are kept per workout in this browser; Finish workout saves
 * the Workout duration to the log.
 */
export function StopwatchPanel({ sessionId, autoOpen = false }: { sessionId: string; autoOpen?: boolean }) {
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [w, setW] = useState<Watches>(EMPTY);
  const [now, setNow] = useState(() => Date.now());
  const [pip, setPip] = useState<Window | null>(null);
  const [err, setErr] = useState("");
  const pipRef = useRef<Window | null>(null);

  useEffect(() => {
    const saved = loadWatches(sessionId);
    setW(saved);
    // Started from the dumbbell: open the panel so Workout duration is one tap away, then drop ?timer=1.
    if (autoOpen) {
      if (saved.work.since === null && saved.work.acc === 0) {
        setOpen(true);
        setMin(false);
      }
      try {
        const u = new URL(window.location.href);
        u.searchParams.delete("timer");
        window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
      } catch {
        /* ignore */
      }
    }
    try {
      setBox(clamp((JSON.parse(localStorage.getItem(BOX_KEY) ?? "null") as Box | null) ?? DEFAULT_BOX()));
    } catch {
      setBox(DEFAULT_BOX());
    }
    const onResize = () => setBox((b) => (b ? clamp(b) : b));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [sessionId, autoOpen]);

  const running = w.work.since !== null || w.rest.since !== null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);

  const update = (k: keyof Watches, f: (x: Watches[typeof k], t: number) => Watches[typeof k]) =>
    setW((cur) => {
      const t = Date.now();
      const next = { ...cur, [k]: f(cur[k], t) };
      saveWatches(sessionId, next);
      setNow(t);
      return next;
    });

  const saveBox = () =>
    setBox((b) => {
      if (b)
        try {
          localStorage.setItem(BOX_KEY, JSON.stringify(b));
        } catch {
          /* private mode */
        }
      return b;
    });
  const startDrag = (e: React.PointerEvent) => {
    if (!box || (e.target as HTMLElement).closest("button")) return;
    const sx = e.clientX - box.x;
    const sy = e.clientY - box.y;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setBox((b) => (b ? clamp({ ...b, x: ev.clientX - sx, y: ev.clientY - sy }) : b));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      saveBox();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  const startResize = (e: React.PointerEvent) => {
    if (!box) return;
    e.preventDefault();
    const start = { x: e.clientX, w: box.w };
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setBox((b) => (b ? clamp({ ...b, w: start.w + ev.clientX - start.x }) : b));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      saveBox();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  const pin = async () => {
    const api = pipApi();
    if (!api) return setErr("Pinning over other apps needs Edge or Chrome on a computer.");
    try {
      const win = await api.requestWindow({ width: box?.w ?? 320, height: 260 });
      for (const s of Array.from(document.styleSheets)) {
        try {
          const el = win.document.createElement("style");
          el.textContent = Array.from(s.cssRules).map((r) => r.cssText).join("\n");
          win.document.head.appendChild(el);
        } catch {
          if (s.href) {
            const link = win.document.createElement("link");
            link.rel = "stylesheet";
            link.href = s.href;
            win.document.head.appendChild(link);
          }
        }
      }
      win.document.documentElement.className = document.documentElement.className;
      win.document.body.className = "bg-panel text-ink";
      win.document.title = "Stopwatch";
      win.addEventListener("pagehide", () => {
        pipRef.current = null;
        setPip(null);
      });
      pipRef.current = win;
      setPip(win);
      setOpen(false);
    } catch {
      setErr("Couldn't pin the window.");
    }
  };
  const unpin = () => {
    pipRef.current?.close();
    pipRef.current = null;
    setPip(null);
    setOpen(true);
  };
  useEffect(() => () => pipRef.current?.close(), []);

  const row = (k: keyof Watches) => {
    const on = w[k].since !== null;
    const ms = elapsed(w[k], now);
    return (
      <div className="grid gap-2 px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold uppercase tracking-wide text-muted">{LABELS[k]}</span>
          <span className={cx("num text-[32px] font-bold tabular-nums leading-none", on ? "text-ink" : "text-ink/70")}>{clock(ms)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => update(k, on ? pauseWatch : startWatch)} className={cx("min-h-11 rounded-xl text-[15px] font-semibold", on ? "border border-line bg-bg text-ink" : "bg-accent text-white")}>
            {on ? "Pause" : ms > 0 ? "Resume" : "Start"}
          </button>
          <button type="button" onClick={() => update(k, (_, t) => (k === "rest" && on ? { acc: 0, since: t } : resetWatch()))} disabled={ms === 0} className="min-h-11 rounded-xl border border-line text-[15px] font-semibold text-muted hover:text-ink disabled:opacity-40">
            {k === "rest" && on ? "Restart" : "Reset"}
          </button>
        </div>
      </div>
    );
  };

  const body = (
    <div className="divide-y divide-line">
      {row("work")}
      {row("rest")}
      {err && <p className="px-4 py-2 text-[12px] text-loss">{err}</p>}
    </div>
  );

  const bar = (pinned: boolean) => (
    <div onPointerDown={pinned ? undefined : startDrag} className={cx("flex select-none items-center gap-1 border-b border-line px-3 py-1.5", !pinned && "cursor-move touch-none")}>
      <h2 className="flex flex-1 items-center gap-2 truncate text-[14px] font-semibold">
        <span className={cx("h-2 w-2 shrink-0 rounded-full", running ? "animate-pulse bg-win" : "bg-muted")} aria-hidden />
        Stopwatch
        {min && <span className="num text-muted">{clock(elapsed(w.work, now))}</span>}
      </h2>
      {pinned ? (
        <button type="button" onClick={unpin} className="h-8 rounded-lg px-2 text-[12px] font-semibold text-accent hover:bg-accent/10">
          Unpin
        </button>
      ) : (
        <>
          {pipApi() && (
            <button type="button" onClick={pin} title="Keep it on top of other apps" className="h-8 rounded-lg px-2 text-[12px] font-semibold text-accent hover:bg-accent/10">
              Pin
            </button>
          )}
          <button type="button" onClick={() => setMin((m) => !m)} aria-label={min ? "Expand" : "Minimize"} className="grid h-8 w-8 place-items-center rounded-lg text-[16px] text-muted hover:text-ink">
            {min ? "▢" : "–"}
          </button>
          <button type="button" aria-label="Close Stopwatch" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:text-ink">
            <IconX width={16} height={16} />
          </button>
        </>
      )}
    </div>
  );

  return (
    <>
      {!open && (
        <button
          type="button"
          data-guest-ok
          onClick={() => (pip ? pip.focus() : (setOpen(true), setMin(false)))}
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] right-4 z-40 flex min-h-11 items-center gap-2 rounded-full border border-line bg-panel px-4 text-[14px] font-semibold shadow-lg hover:border-accent/60 lg:bottom-6 lg:right-6"
        >
          <span className={cx("h-2.5 w-2.5 rounded-full", running ? "animate-pulse bg-win" : "bg-muted")} aria-hidden />
          {pip ? "Stopwatch (pinned)" : running ? <span className="num">{clock(elapsed(w.work, now))}</span> : "Stopwatch"}
        </button>
      )}

      {open && !pip && box && (
        <div role="dialog" aria-label="Stopwatch" data-guest-ok style={{ left: box.x, top: box.y, width: box.w }} className="fixed z-50 overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
          {bar(false)}
          {!min && body}
          {!min && <div onPointerDown={startResize} aria-hidden className="absolute bottom-0 right-0 h-5 w-5 cursor-ew-resize touch-none" style={{ background: "linear-gradient(135deg, transparent 50%, var(--color-line) 50%)" }} />}
        </div>
      )}

      {pip &&
        createPortal(
          <div className="flex h-screen flex-col bg-panel text-ink">
            {bar(true)}
            {body}
          </div>,
          pip.document.body,
        )}
    </>
  );
}
