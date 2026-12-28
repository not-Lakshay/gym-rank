/**
 * Run:  node lib/validate.test.ts
 */
import assert from "node:assert/strict";
import { cleanName, liftChanges, recordsBroken } from "./validate.ts";

const form = (fields: Record<string, string>) => (name: string) => fields[name] ?? "";
const stored = [{ movement: "squat" as const, weightKg: 100, reps: 5, isEstimate: false }];

// Only what changed: the unchanged squat is skipped so it keeps its co-signs.
assert.deepEqual(
  liftChanges(form({ "squat.kg": "100", "squat.reps": "5", "bench.kg": "60", "bench.reps": "8" }), stored, 75),
  { changes: [{ movement: "bench", weightKg: 60, reps: 8, isEstimate: false }] },
);

// Blank optional rows are fine; pull-ups need only reps.
assert.deepEqual(liftChanges(form({ "pullups.reps": "10" }), [], 75), {
  changes: [{ movement: "pullups", weightKg: null, reps: 10, isEstimate: false }],
});

// A half-filled row fails the whole form and names the lift.
assert.deepEqual(liftChanges(form({ "deadlift.kg": "120" }), [], 75), {
  error: "Deadlift: enter both the weight and the reps.",
});

// An invalid row fails too, before anything is saved.
const bad = liftChanges(form({ "bench.kg": "60", "bench.reps": "8", "squat.kg": "100", "squat.reps": "40" }), [], 75);
assert.ok("error" in bad && bad.error.startsWith("Squat:"));

// PRs: beating the best-ever est. 1RM (or reps) counts; matching it, or a
// first-ever entry, doesn't.
assert.deepEqual(
  recordsBroken(
    [
      { movement: "squat", weightKg: 100, reps: 5, isEstimate: false }, // est. 116.7 > 110
      { movement: "bench", weightKg: 60, reps: 1, isEstimate: false }, // 60 = 60
      { movement: "deadlift", weightKg: 140, reps: 1, isEstimate: false }, // no history
      { movement: "pullups", weightKg: null, reps: 12, isEstimate: false }, // 12 > 10
    ],
    { squat: 110, bench: 60, pullups: 10 },
  ),
  ["squat", "pullups"],
);

// Doing a lift you had only estimated is a change, even at the same number.
const guessed = [{ movement: "deadlift" as const, weightKg: 100, reps: 1, isEstimate: true }];
const same = { "deadlift.kg": "100", "deadlift.reps": "1" };
assert.deepEqual(liftChanges(form({ ...same, "deadlift.est": "1" }), guessed, 75), { changes: [] });
assert.deepEqual(liftChanges(form(same), guessed, 75), {
  changes: [{ movement: "deadlift", weightKg: 100, reps: 1, isEstimate: false }],
});

// An estimate is never a PR.
assert.deepEqual(
  recordsBroken([{ movement: "squat", weightKg: 200, reps: 1, isEstimate: true }], { squat: 100 }),
  [],
);

// Names: what the board can't show doesn't count, and real scripts and emoji survive.
assert.equal(cleanName("  Lakshay \n Bhardwaj "), "Lakshay Bhardwaj");
assert.equal(cleanName("\u202Eyahskal"), "yahskal");
for (const blank of ["\u200b\u200b", "\u3164\u3164", "--", "a", "x".repeat(41)]) assert.equal(cleanName(blank), null);
for (const name of ["क्\u200dष", "Sam 🏋\u200d♂", "Zoë", "K2"]) assert.equal(cleanName(name), name);

console.log("validate: all passed");
