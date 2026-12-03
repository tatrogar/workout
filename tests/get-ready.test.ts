import { describe, expect, it } from "vitest";
import { circuitPhases, countdownPhases, newTimer, readySeconds, sideResults, skip, start, view, withReady, workElapsedMs } from "../src/timer/engine";
import { parsePlan } from "../src/plan/parse";
import { createWorkout, exerciseStatus, setTimer, settleTimer, startSession, tickCountdown } from "../src/workout/session";
import { applyReady } from "../src/store/settings";

const S = 1000;
const T0 = new Date("2026-12-03T12:00:00").getTime();
const plan = (t: string) => { const r = parsePlan(t, "lb"); if (!r.ok) throw new Error(); return r.plan; };
const W = "## Warm-up\nother: 5 min\n## Run\ncardio: 20 min";
const workout = () => startSession(createWorkout(plan(W), W, new Date(T0), "w"), new Date(T0));

describe("get-ready before any timer", () => {
  it("applyReady adds it when the setting is on, and not when off or 0", () => {
    expect(applyReady(countdownPhases(300), { readyOn: true, readySec: 5 }).map((p) => p.label)).toEqual(["READY", "WORK"]);
    expect(applyReady(countdownPhases(300), { readyOn: false, readySec: 5 }).map((p) => p.label)).toEqual(["WORK"]);
    expect(applyReady(countdownPhases(300), { readyOn: true, readySec: 0 }).map((p) => p.label)).toEqual(["WORK"]);
  });
  it("work time leaves out the get-ready seconds", () => {
    const t = start(newTimer(withReady(countdownPhases(300), 5)), T0);
    expect(readySeconds(t)).toBe(5);
    expect(workElapsedMs(t, T0 + 3 * S)).toBe(0);
    expect(workElapsedMs(t, T0 + 65 * S)).toBe(60 * S);
  });
  it("skipping the get-ready starts the work straight away", () => {
    const t = skip(start(newTimer(withReady(countdownPhases(300), 5)), T0), T0 + 2 * S);
    expect(view(t, T0 + 2 * S).phase?.label).toBe("WORK");
    expect(workElapsedMs(t, T0 + 12 * S)).toBe(10 * S);
  });
  it("a warm-up with get-ready logs its planned time, not plus 5 seconds", () => {
    let w = setTimer(workout(), { exerciseIndex: 0, state: start(newTimer(withReady(countdownPhases(300), 5)), T0) });
    expect(tickCountdown(w, T0 + 301 * S)).toBe(w); // still 4s to go
    w = tickCountdown(w, T0 + 306 * S);
    expect(w.exercises[0].durationSec).toBe(300);
    expect(exerciseStatus(w.exercises[0])).toBe("done");
  });
  it("leaving cardio logs work time only", () => {
    const w = setTimer(workout(), { exerciseIndex: 1, state: start(newTimer(withReady(countdownPhases(1200), 5)), T0) });
    expect(settleTimer(w, T0 + 605 * S).exercises[1].durationSec).toBe(600);
    expect(settleTimer(w, T0 + 3 * S).timer).toBeUndefined();
  });
  it("circuits with get-ready still count rounds and per-side results the same", () => {
    const t = start(newTimer(withReady(circuitPhases(1, [{ name: "Side plank", sec: 20, perSide: true }], undefined, undefined, { first: "L", switchSec: 5 }), 5)), T0);
    expect(view(t, T0 + 3 * S).phase?.label).toBe("READY");
    expect(view(t, T0 + 6 * S).phase).toMatchObject({ label: "MOVE", side: "L" });
    expect(sideResults(t, T0 + 51 * S)).toEqual([{ round: 1, moveIndex: 0, side: "L", value: 20 }, { round: 1, moveIndex: 0, side: "R", value: 20 }]);
  });
});
