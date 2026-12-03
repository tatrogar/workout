import type { CircuitMove, Seconds, Side } from "../plan/types";

/** sec 0 means "wait for Done" (a rep-count move).
 *  side/part mark the two halves of a per-side move: part 1 is the first side, part 2 the second. */
export type Phase = {
  label: "WORK" | "REST" | "HOLD" | "MOVE" | "REST_TIMER" | "READY" | "SWITCH";
  sec: Seconds;
  round: number;
  moveIndex?: number;
  side?: Side;
  part?: 1 | 2;
};
export type SideOptions = { first: Side; switchSec: Seconds };
export const DEFAULT_SIDES: SideOptions = { first: "L", switchSec: 5 };

const other = (s: Side): Side => (s === "L" ? "R" : "L");

/** First side, a switch prep (if any), second side — each phase built by `make`. */
function bothSides(make: (side: Side, part: 1 | 2) => Phase, round: number, o: SideOptions, moveIndex?: number): Phase[] {
  const out = [make(o.first, 1)];
  if (o.switchSec > 0) out.push({ label: "SWITCH", sec: o.switchSec, round, ...(moveIndex !== undefined ? { moveIndex } : {}) });
  out.push(make(other(o.first), 2));
  return out;
}
export type TimerState = { phases: Phase[]; startedAt: number | null; pausedAt: number | null; pausedTotalMs: number };
export type TimerView = { index: number; phase: Phase | null; remainingSec: number; done: boolean; waiting: boolean };
export type Cue = "WORK" | "REST" | "WARN" | "END";

export function intervalPhases(rounds: number, workSec: Seconds, restSec: Seconds): Phase[] {
  const out: Phase[] = [];
  for (let r = 1; r <= rounds; r++) {
    out.push({ label: "WORK", sec: workSec, round: r });
    if (r < rounds && restSec > 0) out.push({ label: "REST", sec: restSec, round: r });
  }
  return out;
}

export function holdPhases(sets: number, holdSec: Seconds, restSec?: Seconds, perSide = false, o: SideOptions = DEFAULT_SIDES): Phase[] {
  const out: Phase[] = [];
  for (let r = 1; r <= sets; r++) {
    if (perSide) out.push(...bothSides((side, part) => ({ label: "HOLD", sec: holdSec, round: r, side, part }), r, o));
    else out.push({ label: "HOLD", sec: holdSec, round: r });
    if (r < sets && restSec) out.push({ label: "REST", sec: restSec, round: r });
  }
  return out;
}

export function circuitPhases(rounds: number, moves: CircuitMove[], restSec?: Seconds, moveRestSec?: Seconds, o: SideOptions = DEFAULT_SIDES): Phase[] {
  const out: Phase[] = [];
  for (let r = 1; r <= rounds; r++) {
    moves.forEach((m, i) => {
      // A timed per-side move runs both sides hands-free; a rep move (sec 0) waits for Done.
      if (m.perSide && m.sec) out.push(...bothSides((side, part) => ({ label: "MOVE", sec: m.sec!, round: r, moveIndex: i, side, part }), r, o, i));
      else out.push({ label: "MOVE", sec: m.sec ?? 0, round: r, moveIndex: i });
      if (moveRestSec && i < moves.length - 1) out.push({ label: "REST", sec: moveRestSec, round: r });
    });
    if (r < rounds && restSec) out.push({ label: "REST", sec: restSec, round: r });
  }
  return out;
}

const STOPWATCH_SEC = 24 * 3600;
/** A cardio stopwatch: one very long WORK phase; elapsed time is the result. */
export function stopwatchPhases(): Phase[] {
  return [{ label: "WORK", sec: STOPWATCH_SEC, round: 1 }];
}
export function isStopwatch(s: TimerState): boolean {
  return s.phases.length === 1 && s.phases[0].label === "WORK" && s.phases[0].sec === STOPWATCH_SEC;
}

/** One countdown from a planned duration (warm-ups, cardio). Elapsed time keeps running past zero. */
export function countdownPhases(sec: Seconds): Phase[] {
  return [{ label: "WORK", sec, round: 1 }];
}

/** Puts a short get-ready countdown in front, so the phone can be set down first. */
export function withReady(phases: Phase[], sec: Seconds = 5): Phase[] {
  return [{ label: "READY", sec, round: 1 }, ...phases];
}

export function restPhases(sec: Seconds): Phase[] {
  return [{ label: "REST_TIMER", sec, round: 1 }];
}

export function newTimer(phases: Phase[]): TimerState {
  return { phases, startedAt: null, pausedAt: null, pausedTotalMs: 0 };
}

export function elapsedMs(s: TimerState, now: number): number {
  if (s.startedAt === null) return 0;
  return Math.max(0, (s.pausedAt ?? now) - s.startedAt - s.pausedTotalMs);
}

export function start(s: TimerState, now: number): TimerState {
  if (s.startedAt !== null) return s;
  return { ...s, startedAt: now, pausedAt: null, pausedTotalMs: 0 };
}

export function pause(s: TimerState, now: number): TimerState {
  if (s.startedAt === null || s.pausedAt !== null) return s;
  return { ...s, pausedAt: now };
}

export function resume(s: TimerState, now: number): TimerState {
  if (s.pausedAt === null) return s;
  return { ...s, pausedAt: null, pausedTotalMs: s.pausedTotalMs + (now - s.pausedAt) };
}

/** Where elapsed time lands: phase index and where that phase started (ms). */
function locate(phases: Phase[], elapsed: number): { index: number; phaseStart: number; waiting: boolean } {
  let t = 0;
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (p.sec === 0) return { index: i, phaseStart: t, waiting: true };
    const end = t + p.sec * 1000;
    if (elapsed < end) return { index: i, phaseStart: t, waiting: false };
    t = end;
  }
  return { index: phases.length, phaseStart: t, waiting: false };
}

export function view(s: TimerState, now: number): TimerView {
  const e = elapsedMs(s, now);
  const { index, phaseStart, waiting } = locate(s.phases, e);
  if (index >= s.phases.length) return { index, phase: null, remainingSec: 0, done: true, waiting: false };
  const phase = s.phases[index];
  const remainingSec = waiting ? 0 : (phaseStart + phase.sec * 1000 - e) / 1000;
  return { index, phase, remainingSec, done: false, waiting };
}

function withPhaseSec(s: TimerState, index: number, sec: Seconds): TimerState {
  const phases = s.phases.map((p, i) => (i === index ? { ...p, sec } : p));
  return { ...s, phases };
}

export function addSeconds(s: TimerState, sec: number, now: number): TimerState {
  const v = view(s, now);
  if (v.done || !v.phase || v.waiting) return s; // a rep move waits for Done; extra time means nothing there
  return withPhaseSec(s, v.index, Math.max(0.001, v.phase.sec + sec));
}

/** End the current phase now. Starts the timer if it wasn't running. */
export function skip(s: TimerState, now: number): TimerState {
  const started = start(s, now);
  const e = elapsedMs(started, now);
  const { index, phaseStart } = locate(started.phases, e);
  if (index >= started.phases.length) return started;
  return withPhaseSec(started, index, Math.max(0.001, (e - phaseStart) / 1000));
}

function cueFor(label: Phase["label"]): Cue {
  return label === "REST" || label === "REST_TIMER" || label === "SWITCH" ? "REST" : "WORK";
}

/** Longer than this between ticks means the app was asleep (phone locked, tab hidden). */
export const MAX_TICK_GAP_MS = 1500;

/** Cues to fire for the clock moving from prevNow to now. Missed cues are never replayed: after a sleep, nothing fires. */
export function crossedCues(s: TimerState, prevNow: number, now: number): Cue[] {
  if (s.startedAt === null || now - prevNow > MAX_TICK_GAP_MS) return [];
  const a = view(s, prevNow);
  const b = view(s, now);
  if (b.done) return a.done ? [] : ["END"];
  if (b.index !== a.index) return [cueFor(b.phase!.label)];
  if (b.waiting) return [];
  for (const k of [1, 2, 3]) if (b.remainingSec <= k && a.remainingSec > k) return ["WARN"];
  return [];
}

/** How many phases with this label (and optional filter) have fully finished by `now`. */
export function completedPhases(s: TimerState, now: number, label: Phase["label"], filter: (p: Phase) => boolean = () => true): number {
  const v = view(s, now);
  return s.phases.slice(0, v.index).filter((p) => p.label === label && filter(p)).length;
}

export type SideResult = { round: number; moveIndex?: number; side: Side; value: Seconds };

/** Seconds actually held on each finished side. A side skipped early counts the time it ran. */
export function sideResults(s: TimerState, now: number): SideResult[] {
  const v = view(s, now);
  return s.phases.slice(0, v.index)
    .filter((p) => p.side !== undefined && (p.label === "HOLD" || p.label === "MOVE"))
    .map((p) => ({ round: p.round, ...(p.moveIndex !== undefined ? { moveIndex: p.moveIndex } : {}), side: p.side!, value: Math.round(p.sec) }));
}

/** Seconds the get-ready actually lasted (less if it was skipped early). 0 if there is none. */
export function readySeconds(s: TimerState): number {
  return s.phases[0]?.label === "READY" ? s.phases[0].sec : 0;
}

/** Time spent on the work itself: elapsed time minus the get-ready. */
export function workElapsedMs(s: TimerState, now: number): number {
  return Math.max(0, elapsedMs(s, now) - readySeconds(s) * 1000);
}
