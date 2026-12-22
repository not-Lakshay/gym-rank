/**
 * Run:  node lib/standards.test.ts
 */
import assert from "node:assert/strict";
import { estimatedLift, noviceOneRepMax } from "./standards.ts";

assert.equal(noviceOneRepMax("squat", 70, "male"), 70);
assert.equal(noviceOneRepMax("bench", 70, "male"), 52.5);
assert.equal(noviceOneRepMax("deadlift", 70, "male"), 87.5);
// Rounds to a weight you can load on a bar: 0.75 x 73 = 54.75 -> 55.
assert.equal(noviceOneRepMax("bench", 73, "male"), 55);
// Women have their own ratios.
assert.equal(noviceOneRepMax("bench", 60, "female"), 30);
// Optional lifts have no stand-in.
assert.equal(noviceOneRepMax("pullups", 70, "male"), null);
assert.equal(noviceOneRepMax("overhead_press", 70, "male"), null);

// Nothing else known: the bodyweight figure.
assert.deepEqual(estimatedLift("deadlift", 70, {}, "male"), { kg: 87.5, from: [] });
// Scaled from a known squat, then 0.9 so a guess stays beatable:
// 116.7 x 1.25 x 0.9 = 131.3 -> 132.5.
assert.deepEqual(estimatedLift("deadlift", 72, { squat: 116.7 }, "male"), { kg: 132.5, from: ["squat"] });
// Averaged over two: squat 100 -> 75, deadlift 160 -> 96; mean 85.5 x 0.9 = 76.95 -> 77.5.
assert.deepEqual(estimatedLift("bench", 80, { squat: 100, deadlift: 160 }, "male"), {
  kg: 77.5,
  from: ["squat", "deadlift"],
});
// Its own value and optional lifts don't count; zeros are ignored.
assert.deepEqual(estimatedLift("squat", 70, { squat: 200, overhead_press: 60, bench: 0 }, "male"), {
  kg: 70,
  from: [],
});
// Capped at the movement's plausibility limit (deadlift 450).
assert.equal(estimatedLift("deadlift", 70, { squat: 1000 }, "male")!.kg, 450);
assert.equal(estimatedLift("pullups", 70, { squat: 100 }, "male"), null);
// A tiny half-typed number never suggests 0 kg.
assert.equal(estimatedLift("bench", 70, { squat: 1 }, "male")!.kg, 2.5);

console.log("standards: all passed");
