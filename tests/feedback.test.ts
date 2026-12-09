import assert from "node:assert/strict";
import { test } from "node:test";
import { isEmpty, issueBody, issueTitle, parseClientInput } from "../lib/feedback.ts";

test("vstup z prohlížeče se očistí a neznámý typ padne na dojem", () => {
  const input = parseClientInput({ kind: "hack", rating: 5, message: "  ahoj  ", role: "admin" });
  assert.equal(input.kind, "impression");
  assert.equal(input.rating, null);
  assert.equal(input.message, "ahoj");
  assert.ok(!("role" in input));
});

test("prázdná zpětná vazba se neukládá, samotný palec ano", () => {
  assert.ok(isEmpty({ message: "", rating: null }));
  assert.ok(!isEmpty({ message: "", rating: 1 }));
});

test("issue obsahuje roli a otázku", () => {
  const f = {
    ...parseClientInput({ kind: "demand", context: "empty_search", message: "Interna, Plzeňský, od 600 Kč/h" }),
    ref: "jan",
    userEmail: "lekar@example.cz",
    role: "doctor",
    version: "abc1234",
  };
  assert.match(issueTitle(f), /^\[Poptávka služby\] Interna/);
  const body = issueBody(f);
  assert.match(body, /Role: lékař/);
  assert.match(body, /Jakou službu hledáte/);
  assert.match(body, /Odkaz od: jan/);
});
