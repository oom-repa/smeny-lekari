import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_EMAIL, resolveDemoLogin } from "../lib/demo-account.ts";

const secret = "vymyslene-heslo-pro-test";

test("demo / demo se přeloží na demo účet", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", secret), { email: DEMO_EMAIL, password: secret });
  assert.deepEqual(resolveDemoLogin(" Demo ", "demo", secret), { email: DEMO_EMAIL, password: secret });
});

test("ostatní přihlášení a chybějící heslo zůstanou beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "spatne", secret), { email: "demo", password: "spatne" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "demo", secret), { email: "jan@firma.cz", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", ""), { email: "demo", password: "demo" });
});
