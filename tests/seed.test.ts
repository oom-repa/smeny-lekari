import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// Výchozí ukázková sada (seed.sql, obnova přes „Přegenerovat demo data“) nesmí vypadat jako testovací zbytky.
test("seed.sql neobsahuje testovací zbytky v datech", async () => {
  const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
  const data = seed
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");
  const values = [...data.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  assert.ok(values.length > 50);
  for (const value of values) {
    assert.doesNotMatch(value, /(^|[^a-z])(test|e2e|demo|lorem|asdf|xxx)/i, `podezřelá hodnota v seedu: ${value}`);
  }
});

test("termíny služeb v seedu jsou relativní k dnešku", async () => {
  const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
  assert.doesNotMatch(seed, /'\d{4}-\d{2}-\d{2}'/);
  assert.match(seed, /current_date [+-] \d+/);
});
