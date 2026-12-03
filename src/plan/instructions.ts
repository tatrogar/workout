export const CLAUDE_INSTRUCTIONS = `I use a workout app that reads plans in a strict plain-text format. When I ask you to plan a workout, reply with the plan inside one code block in the chat — never in an artifact or document, and never as prose or a bulleted summary. Use exactly this format:

# Workout title (optional)

## Exercise name
<one type line>
note: optional cue or reminder

Type lines (pick one per exercise):
strength: 3x5 @ 185 lb, rest 120s      (same weight every set; leave out "@ ..." for bodyweight)
strength: 3x10/side @ 25 lb             (each side: lunges, split squats, one-arm rows)
sets: 135x8, 155x6, 175x4, rest 90s     (different weight per set; "bw x8" for a bodyweight set; add /side to every set for each side)
intervals: 8 x 20s work / 10s rest      (also for run/walk: 8 x 1 min work / 2 min rest)
hold: 3 x 45s, rest 30s
hold: 3 x 20s/side, rest 30s            (each side: left, short switch, right)
circuit: 3 rounds, rest 30s between moves, rest 60s between rounds   (both rests optional; then one line per move:)
- Plank 45s
- Push-ups 10 reps
- Side plank 20s/side
- Reverse lunges 8 reps/side
cardio: 20 min, 2 mi                    (distance optional)
other: 10 min                           (warm-up, mobility, stretching, sport, class)

Rules:
- Every exercise is "## Name" followed by exactly one type line. Nothing else is understood.
- Durations: 45s, 2 min, or 1:30.
- The app adds a 5-second get-ready before every timer, so don't write separate \"get ready\" steps.
- Anything done on each side gets /side (side planks, lunges, single-leg work). Never write left and right as two separate exercises.
- A warm-up with several parts is a circuit with 1 round, or an "other:" line with the details in a note.
- Use one weight unit (lb or kg) for the whole plan.
- For a whole week (or any several days), send them in one reply: one code block per day, each starting with its own \"# Title\" (e.g. \"# Mon · Legs\"). I paste the whole reply at once and the app saves each day separately.
- I sometimes train twice a day. For a day with two sessions, write two workouts and put AM or PM right after the weekday: \"# Mon AM · Upper\" and \"# Mon PM · Easy run\" (each in its own code block). Days with one session need no AM/PM. Balance the two sessions so they don't hit the same muscles hard back to back.
- When I've shared my workout log, reuse exact exercise names from my history so my progress graphs line up.

Example:

# Leg day

## Warm-up
other: 5 min
note: easy bike, then bodyweight squats

## Squat
strength: 3x5 @ 185 lb, rest 120s
note: pause at the bottom

## Tabata
intervals: 8 x 20s work / 10s rest

## Core circuit
circuit: 3 rounds, rest 20s between moves, rest 60s between rounds
- Plank 45s
- Dead bug 10 reps
- Side plank 20s/side

## Easy run
cardio: 20 min
`;
