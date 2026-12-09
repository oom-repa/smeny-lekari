import assert from "node:assert/strict";
import { test } from "node:test";
import {
  claimBlocker,
  doctorRateFrom,
  doctorWarnings,
  forDoctor,
  forHospital,
  hourlyRate,
  matchesFilter,
  monthlySummary,
  shiftHours,
  shiftPay,
  toCsv,
} from "../lib/shifts.ts";

const night = { timeFrom: "18:00:00", timeTo: "06:00:00", rateType: "hour" as const, rate: 600 };

test("noční služba přes půlnoc má 12 hodin", () => {
  assert.equal(shiftHours(night), 12);
  assert.equal(shiftHours({ timeFrom: "07:00", timeTo: "19:00" }), 12);
  assert.equal(shiftHours({ timeFrom: "07:00", timeTo: "07:00" }), 24);
});

test("výdělek z hodinové i fixní sazby", () => {
  assert.equal(shiftPay(night), 7200);
  const fixed = { ...night, rateType: "fixed" as const, rate: 9000 };
  assert.equal(shiftPay(fixed), 9000);
  assert.equal(hourlyRate(fixed), 750);
});

test("filtr volných služeb", () => {
  const shift = { ...night, specialty: "Chirurgie", date: "2027-01-15", region: "Plzeňský" };
  assert.ok(matchesFilter(shift, {}));
  assert.ok(matchesFilter(shift, { specialty: "Chirurgie", region: "Plzeňský", from: "2027-01-01", minRate: 500 }));
  assert.ok(!matchesFilter(shift, { specialty: "Interna" }));
  assert.ok(!matchesFilter(shift, { to: "2027-01-10" }));
  assert.ok(!matchesFilter(shift, { minRate: 700 }));
});

test("měsíční přehled sčítá fakturaci, výplaty a marži", () => {
  const rows = [
    { ...night, doctorRate: 500, hospital: "Nemocnice A", doctor: "MUDr. X" },
    { ...night, doctorRate: 500, hospital: "Nemocnice A", doctor: "MUDr. Y" },
    { ...night, rateType: "fixed" as const, rate: 5000, doctorRate: 4000, hospital: "Nemocnice B", doctor: "MUDr. X" },
  ];
  const { hospitals, doctors, totals } = monthlySummary(rows);
  assert.deepEqual(hospitals[0], { name: "Nemocnice A", shifts: 2, hours: 24, amount: 14400, margin: 2400 });
  assert.deepEqual(doctors[0], { name: "MUDr. X", shifts: 2, hours: 24, amount: 10000, margin: 2200 });
  assert.deepEqual(totals, { billing: 19400, payouts: 16000, margin: 3400 });
});

test("odměna lékaře z ceny a marže, pohledy rolí", () => {
  assert.equal(doctorRateFrom(600, 0), 600);
  assert.equal(doctorRateFrom(600, 25), 450);
  const shift = { ...night, doctorRate: 500 };
  assert.deepEqual(forDoctor(shift), { ...night, rate: 500 });
  assert.deepEqual(forHospital(shift), night);
  assert.ok(!("doctorRate" in forDoctor(shift)));
});

test("upozornění na roční hodiny a měsíční limit DPP", () => {
  assert.deepEqual(doctorWarnings(100, 5000, null), []);
  assert.equal(doctorWarnings(301, 5000, null).length, 1);
  assert.equal(doctorWarnings(100, 5000, 4000).length, 1);
  assert.deepEqual(doctorWarnings(100, 3000, 4000), []);
});

test("CSV se středníky a uvozovkami", () => {
  assert.equal(toCsv(["a", "b"], [["x;y", 1]]), '﻿a;b\r\n"x;y";1\r\n');
});

test("službu vezme jen schválený lékař se shodnou odborností a atestací", () => {
  const doctor = { approved: true, specialty: "Interna", attested: false };
  const shift = { specialty: "Interna", attestationReq: "both" };
  assert.equal(claimBlocker(doctor, shift), null);
  assert.equal(claimBlocker(doctor, { ...shift, attestationReq: "supervised" }), null);
  assert.equal(claimBlocker({ ...doctor, approved: false }, shift), "čeká na schválení");
  assert.equal(claimBlocker(doctor, { ...shift, specialty: "Chirurgie" }), "jiná odbornost");
  assert.equal(claimBlocker(doctor, { ...shift, attestationReq: "attested" }), "vyžaduje atestaci");
  assert.equal(claimBlocker({ ...doctor, attested: true }, { ...shift, attestationReq: "attested" }), null);
});
