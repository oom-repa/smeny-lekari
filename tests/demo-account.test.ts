import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEMO_DOCTOR_EMAIL,
  DEMO_EMAIL,
  DEMO_HOSPITAL_EMAIL,
  demoAccount,
  resolveDemoLogin,
} from "../lib/demo-account.ts";

const secret = "vymyslene-heslo-pro-test";

test("demo / demo se přeloží na demo provozovatele", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", secret), { email: DEMO_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin(" Demo ", "demo", secret), { email: DEMO_EMAIL, password: secret });
});

test("demo-nemocnice a demo-lekar s heslem demo se přeloží na své demo účty", () => {
  assert.deepEqual(resolveDemoLogin("demo-nemocnice", "demo", secret), { email: DEMO_HOSPITAL_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin("demo-lekar", "demo", secret), { email: DEMO_DOCTOR_EMAIL, password: secret });
});

test("ostatní přihlášení a chybějící heslo zůstanou beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "spatne", secret), { email: "demo", password: "spatne" });
  assert.deepEqual(resolveDemoLogin("demo-lekar", "demo-lekar", secret), { email: "demo-lekar", password: "demo-lekar" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "demo", secret), { email: "jan@firma.cz", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo-nemocnice", "demo", ""), { email: "demo-nemocnice", password: "demo" });
});

test("role demo účtů", () => {
  assert.equal(demoAccount(DEMO_EMAIL)?.role, "admin");
  assert.equal(demoAccount(DEMO_HOSPITAL_EMAIL.toUpperCase())?.role, "hospital");
  assert.equal(demoAccount(DEMO_DOCTOR_EMAIL)?.role, "doctor");
  assert.equal(demoAccount("jan@firma.cz"), undefined);
});
