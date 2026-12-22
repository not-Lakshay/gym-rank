/**
 * Prints the README's Results table with live numbers. Reads only.
 *   node --env-file=.env.local scripts/results.mjs
 */
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

const [r] = await sql`
  with real as (select * from lifts where not is_estimate)
  select
    (select count(*) from lifters) as signups,
    (select count(distinct lifter_id) from real) as one_lift,
    (select count(*) from (
      select lifter_id from real where movement in ('squat', 'bench', 'deadlift')
      group by lifter_id having count(*) = 3) t) as full_total,
    (select count(distinct l.lifter_id) from real l
      join lift_cosigns c on c.lift_id = l.id) as cosigned,
    (select count(*) from (
      select e.lifter_id from events e where e.lifter_id is not null
      group by e.lifter_id
      having count(distinct (e.created_at at time zone 'Asia/Kolkata')::date) > 1) t) as returned
`;

console.log(`| Metric | Count |
|---|---|
| Signups | ${r.signups} |
| Entered at least one lift | ${r.one_lift} |
| Completed squat, bench and deadlift | ${r.full_total} |
| Had at least one lift co-signed | ${r.cosigned} |
| Saved something on two or more different days | ${r.returned} |`);
