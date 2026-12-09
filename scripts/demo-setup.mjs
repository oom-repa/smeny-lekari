// Demo při buildu (po migracích), idempotentně a bez ručních kroků:
// 1) fiktivní data ze seed.sql, pokud v databázi ještě nejsou (pak je jednou denně obnovuje cron),
// 2) demo účty (lekar.pepa, nemocnice.velka, provozovatel) v Neon Auth s heslem z env DEMO_PASSWORD a jejich role (lib/demo-users.ts).
// Na Vercelu běží jen při produkčním buildu. Chyba build nezastaví: demo účet se pak založí
// při prvním přihlášení (app/api/auth/[...path]).
import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`demo-setup: přeskočeno (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.log("demo-setup: přeskočeno (chybí DATABASE_URL)");
  process.exit(0);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL.replace("-pooler.", ".") });
await client.connect();
try {
  const { rows } = await client.query("SELECT 1 FROM hospitals WHERE user_id LIKE 'seed-%' LIMIT 1");
  if (rows.length) {
    console.log("demo-setup: ukázková data už jsou");
  } else {
    await client.query(await readFile(new URL("../seed.sql", import.meta.url), "utf8"));
    console.log("demo-setup: ukázková data nahrána (seed.sql)");
  }
} catch (error) {
  console.warn("demo-setup: seed se nepovedl", error);
}

if (process.env.DEMO_PASSWORD) {
  try {
    // Čistý TypeScript bez aliasů, Node ho spustí přímo (type stripping, Node ≥ 22.18).
    const { ensureDemoUsers } = await import("../lib/demo-users.ts");
    const created = await ensureDemoUsers(client, process.env.DEMO_PASSWORD);
    console.log(`demo-setup: demo účty v pořádku${created.length ? `, nově založené: ${created.length}` : ""}`);
  } catch (error) {
    console.warn("demo-setup: demo účty se nepodařilo založit, založí se při prvním přihlášení", error);
  }
} else {
  console.log("demo-setup: DEMO_PASSWORD chybí, demo účty přeskočeny");
}

await client.end();
