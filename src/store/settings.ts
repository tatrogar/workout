import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Side, Units } from "../plan/types";
import { withReady, type Phase } from "../timer/engine";

export type Settings = {
  units: Units;
  // cues
  sound: boolean;
  vibration: boolean;
  flash: boolean;
  voice: boolean;        // spoken cues
  voiceDetail: boolean;  // also say round numbers and move names
  // timers
  defaultRestOn: boolean;
  defaultRestSec: number; // rest after a strength set when the plan gives none
  readyOn: boolean;
  readySec: number;       // get-ready countdown before intervals and holds
  switchOn: boolean;
  switchSec: number;      // prep between the two sides of a timed per-side move
  firstSide: Side;
  /** Day the calendar week and the Trends weekly bars start on. */
  weekStart: "mon" | "sun";
  // workout screen
  showEffort: boolean;
  showLastTime: boolean;
  showPlates: boolean;
  showBests: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  units: "lb",
  sound: true, vibration: true, flash: true, voice: true, voiceDetail: true,
  defaultRestOn: true, defaultRestSec: 90, readyOn: true, readySec: 5,
  switchOn: true, switchSec: 5, firstSide: "L", weekStart: "mon",
  showEffort: true, showLastTime: true, showPlates: true, showBests: true,
};

type SettingsState = Settings & { set(patch: Partial<Settings>): void };

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({ ...DEFAULT_SETTINGS, set: (patch) => set(patch) }),
    { name: "workout.settings", version: 1 },
  ),
);

/** Side options for the timer engine, from settings. */
export function sideOptions(s: Pick<Settings, "switchOn" | "switchSec" | "firstSide">): { first: Side; switchSec: number } {
  return { first: s.firstSide, switchSec: s.switchOn ? Math.max(0, s.switchSec) : 0 };
}

/** Put the get-ready countdown in front of a timer's phases, if it's switched on. */
export function applyReady(phases: Phase[], s: Pick<Settings, "readyOn" | "readySec">): Phase[] {
  return s.readyOn && s.readySec > 0 ? withReady(phases, s.readySec) : phases;
}
