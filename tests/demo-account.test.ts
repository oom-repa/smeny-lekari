import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyPassword as betterAuthVerify } from "@better-auth/utils/password";
import {
  DEMO_ACCOUNTS,
  DEMO_DOCTOR_EMAIL,
  DEMO_EMAIL,
  DEMO_HOSPITAL_EMAIL,
  demoAccount,
  demoAccountByLogin,
  resolveDemoLogin,
} from "../lib/demo-account.ts";
import { ensureDemoUsers, hashPassword, verifyPassword, type Queryable } from "../lib/demo-users.ts";

const secret = "vymyslene-heslo-pro-test";

test("personalizovaná jména s heslem demo se přeloží na své demo účty", () => {
  assert.deepEqual(resolveDemoLogin("lekar.pepa", "demo", secret), { email: DEMO_DOCTOR_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin("nemocnice.velka", "demo", secret), { email: DEMO_HOSPITAL_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin(" Provozovatel ", "demo", secret), { email: DEMO_EMAIL, password: secret });
});

test("demo1–demo3 zůstávají skrytými aliasy", () => {
  assert.deepEqual(resolveDemoLogin("demo1", "demo", secret), { email: DEMO_DOCTOR_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin("demo2", "demo", secret), { email: DEMO_HOSPITAL_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin(" Demo3 ", "demo", secret), { email: DEMO_EMAIL, password: secret });
});

test("přihlašovací jména: malá písmena bez diakritiky, role.jméno, jeden účet na roli", () => {
  for (const a of DEMO_ACCOUNTS) assert.match(a.login, /^[a-z]+(\.[a-z]+)?$/);
  assert.equal(new Set(DEMO_ACCOUNTS.map((a) => a.role)).size, DEMO_ACCOUNTS.length);
  const logins = DEMO_ACCOUNTS.flatMap((a) => [a.login, ...a.aliases]);
  assert.equal(new Set(logins).size, logins.length);
});

test("zobrazované jméno odpovídá přihlašovacímu", () => {
  assert.equal(demoAccountByLogin("lekar.pepa")?.name, "MUDr. Pepa Dvořák");
  assert.equal(demoAccountByLogin("nemocnice.velka")?.name, "Nemocnice Velká");
  assert.equal(demoAccountByLogin("provozovatel")?.name, "Provozovatel");
});

test("demo / demo zůstává aliasem provozovatele", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", secret), { email: DEMO_EMAIL, password: secret });
  assert.equal(demoAccountByLogin("demo")?.role, "admin");
});

test("pořadí rolí: lékař, nemocnice, provozovatel", () => {
  assert.deepEqual(
    DEMO_ACCOUNTS.map((a) => [a.login, a.role]),
    [["lekar.pepa", "doctor"], ["nemocnice.velka", "hospital"], ["provozovatel", "admin"]],
  );
});

test("ostatní přihlášení a chybějící heslo zůstanou beze změny", () => {
  assert.deepEqual(resolveDemoLogin("lekar.pepa", "spatne", secret), { email: "lekar.pepa", password: "spatne" });
  assert.deepEqual(resolveDemoLogin("lekar", "demo", secret), { email: "lekar", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo4", "demo", secret), { email: "demo4", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo-lekar", "demo", secret), { email: "demo-lekar", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "demo", secret), { email: "jan@firma.cz", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo2", "demo", ""), { email: "demo2", password: "demo" });
});

test("role demo účtů podle e-mailu", () => {
  assert.equal(demoAccount(DEMO_EMAIL)?.role, "admin");
  assert.equal(demoAccount(DEMO_HOSPITAL_EMAIL.toUpperCase())?.role, "hospital");
  assert.equal(demoAccount(DEMO_DOCTOR_EMAIL)?.role, "doctor");
  assert.equal(demoAccount("jan@firma.cz"), undefined);
});

test("hash hesla je ve formátu Better Auth (ověří ho knihovna Better Auth)", async () => {
  const hash = await hashPassword(secret);
  assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(await betterAuthVerify(hash, secret), true);
  assert.equal(await betterAuthVerify(hash, "jine-heslo"), false);
  assert.equal(await verifyPassword(hash, secret), true);
  assert.equal(await verifyPassword(hash, "jine-heslo"), false);
  assert.equal(await verifyPassword(null, secret), false);
});

/** Falešná databáze: zapisuje dotazy, uživatelé v neon_auth zatím nejsou. */
function fakeClient() {
  const queries: string[] = [];
  const client: Queryable = {
    async query(text) {
      queries.push(text.replace(/\s+/g, " ").trim());
      if (text.includes('INSERT INTO neon_auth."user"')) return { rows: [{ id: `u${queries.length}` }] };
      return { rows: [] };
    },
  };
  return { client, queries };
}

test("ensureDemoUsers založí uživatele (ověřený e-mail), heslo i profil v jedné transakci", async () => {
  const { client, queries } = fakeClient();
  const created = await ensureDemoUsers(client, secret);
  assert.deepEqual(created, DEMO_ACCOUNTS.map((a) => a.email));
  assert.equal(queries[0], "BEGIN");
  assert.equal(queries.at(-1), "COMMIT");
  assert.equal(queries.filter((q) => q.includes('INSERT INTO neon_auth."user"') && q.includes("true, now()")).length, 3);
  assert.equal(queries.filter((q) => q.includes("INSERT INTO neon_auth.account") && q.includes("'credential'")).length, 3);
  assert.equal(queries.filter((q) => q.startsWith("INSERT INTO profiles")).length, 3);
  assert.equal(queries.filter((q) => q.startsWith("INSERT INTO hospitals")).length, 1);
  assert.equal(queries.filter((q) => q.startsWith("INSERT INTO doctors")).length, 1);
});

test("ensureDemoUsers bez hesla nic nedělá a při chybě vrátí transakci", async () => {
  const { client, queries } = fakeClient();
  await assert.rejects(ensureDemoUsers(client, ""));
  assert.equal(queries.length, 0);

  const failing: Queryable & { log: string[] } = {
    log: [],
    async query(text) {
      this.log.push(text);
      if (text.includes("neon_auth")) throw new Error("chyba");
      return { rows: [] };
    },
  };
  await assert.rejects(ensureDemoUsers(failing, secret));
  assert.equal(failing.log.at(-1), "ROLLBACK");
});
