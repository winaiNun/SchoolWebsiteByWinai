// Verifies Row Level Security as the app role: npm run db:rls-check
import "dotenv/config";
import { Client } from "pg";

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const { rows: [school] } = await c.query("SELECT id FROM schools WHERE code = '1000000001'");
  const count = async () => Number((await c.query("SELECT count(*) FROM memberships")).rows[0].count);
  const results: [string, boolean][] = [];

  results.push(["no context sees 0 rows", (await count()) === 0]);

  await c.query("BEGIN");
  await c.query("SELECT set_config('app.school_id', $1, TRUE)", [school.id]);
  results.push(["own school sees its rows", (await count()) > 0]);
  await c.query("ROLLBACK");

  await c.query("BEGIN");
  await c.query("SELECT set_config('app.school_id', $1, TRUE)", ["00000000-0000-0000-0000-000000000000"]);
  results.push(["other school sees 0 rows", (await count()) === 0]);
  await c.query("ROLLBACK");

  await c.query("BEGIN");
  await c.query("SELECT set_config('app.school_id', '00000000-0000-0000-0000-000000000000', TRUE)");
  let blocked = false;
  try {
    await c.query("INSERT INTO school_modules (school_id, module, updated_at) VALUES ($1, 'rls-test', now())", [school.id]);
  } catch { blocked = true; }
  await c.query("ROLLBACK");
  results.push(["cross-school write is rejected", blocked]);

  await c.end();
  for (const [name, ok] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (results.some(([, ok]) => !ok)) process.exit(1);
}

main();
