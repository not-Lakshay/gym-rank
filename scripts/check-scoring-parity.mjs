/**
 * DOTS runs twice: in JavaScript for display, and in Postgres for ranking.
 * The SQL is generated from the same constants (lib/scoring.ts); this
 * asserts that Postgres really computes the same number from it.
 *
 * Run after changing lib/scoring.ts:
 *   node --env-file=.env.local scripts/check-scoring-parity.mjs
 */
import { neon } from "@neondatabase/serverless";
import { DOTS_DENOMINATOR_SQL, dotsScore } from "../lib/scoring.ts";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const cases = [
  { total: 600, bw: 90 },
  { total: 320, bw: 60 },
  { total: 350, bw: 87 },
  { total: 300, bw: 55 },
  { total: 400, bw: 120 },
  { total: 250, bw: 35 },  // below the clamp floor
  { total: 500, bw: 250 }, // above the clamp ceiling
];

let failures = 0;

for (const { total, bw, sex } of cases.flatMap((c) => [
  { ...c, sex: "male" },
  { ...c, sex: "female" },
])) {
  const [row] = await sql`
    with scored as (
      select
        ${total}::double precision as total_kg,
        ${bw}::numeric as bodyweight_kg,
        ${sex}::text as sex
    )
    select (total_kg * 500) / ${sql.unsafe(DOTS_DENOMINATOR_SQL)} as dots
    from scored
  `;

  const fromSql = Number(row.dots);
  const fromJs = dotsScore(total, bw, sex);
  const delta = Math.abs(fromSql - fromJs);
  const ok = delta < 1e-9;

  if (!ok) failures++;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${total}kg @ ${bw}kg ${sex} -> sql ${fromSql.toFixed(6)}, js ${fromJs.toFixed(6)}`,
  );
}

console.log(
  failures === 0
    ? "\nSQL and TypeScript agree."
    : `\n${failures} MISMATCH(ES) — Postgres and JavaScript disagree.`,
);
process.exit(failures === 0 ? 0 : 1);
