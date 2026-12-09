// Čistá logika služeb: číselníky, hodiny, výdělek, filtr, měsíční přehled a CSV.
// Bez závislostí na databázi, aby šla testovat přes node --test.

export const SPECIALTIES = [
  "Chirurgie",
  "Interna",
  "ARO",
  "Pediatrie",
  "Gynekologie a porodnictví",
  "Ortopedie",
  "Neurologie",
  "Urgentní příjem",
  "LSPP",
];

export const REGIONS = [
  "Hlavní město Praha",
  "Středočeský",
  "Jihočeský",
  "Plzeňský",
  "Karlovarský",
  "Ústecký",
  "Liberecký",
  "Královéhradecký",
  "Pardubický",
  "Vysočina",
  "Jihomoravský",
  "Olomoucký",
  "Zlínský",
  "Moravskoslezský",
];

export const STATUS_LABELS: Record<string, string> = {
  free: "volná",
  reserved: "rezervovaná",
  confirmed: "potvrzená",
  done: "odsloužená",
  missed: "neproběhla",
  cancelled: "zrušená",
};

export const ATTESTATION_LABELS: Record<string, string> = {
  attested: "atestovaný",
  supervised: "neatestovaný pod dohledem",
  both: "atestovaný i neatestovaný",
};

/** Roční limit hodin na lékaře, nad kterým admin vidí varování. */
export const YEARLY_HOURS_LIMIT = 300;

/** Upozornění k lékaři v měsíčním přehledu: roční hodiny a měsíční limit DPP (pokud je nastavený). */
export function doctorWarnings(yearHours: number, monthPayout: number, dppMonthlyLimit: number | null) {
  const warnings: string[] = [];
  if (yearHours > YEARLY_HOURS_LIMIT) warnings.push(`${yearHours} h za rok (limit ${YEARLY_HOURS_LIMIT} h)`);
  if (dppMonthlyLimit && monthPayout > dppMonthlyLimit) warnings.push(`nad měsíčním limitem DPP (${formatCzk(dppMonthlyLimit)})`);
  return warnings;
}

type ShiftTimes = { timeFrom: string; timeTo: string };
type ShiftRate = ShiftTimes & { rateType: "hour" | "fixed"; rate: number };

function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Délka služby v hodinách; konec před začátkem znamená přes půlnoc (18:00–06:00 = 12 h). */
export function shiftHours({ timeFrom, timeTo }: ShiftTimes) {
  let diff = minutes(timeTo) - minutes(timeFrom);
  if (diff <= 0) diff += 24 * 60;
  return diff / 60;
}

/** Kč za službu: hodinová sazba × hodiny, nebo fixní částka. */
export function shiftPay(shift: ShiftRate) {
  return shift.rateType === "hour" ? Math.round(shift.rate * shiftHours(shift)) : shift.rate;
}

/** Hodinová sazba (u fixu přepočtená), pro filtr „min. sazba“. */
export function hourlyRate(shift: ShiftRate) {
  return Math.round(shiftPay(shift) / shiftHours(shift));
}

export function formatTime(time: string) {
  return time.slice(0, 5);
}

export function formatDate(date: string) {
  const [y, m, d] = date.split("-");
  return `${Number(d)}. ${Number(m)}. ${y}`;
}

export function formatCzk(amount: number) {
  return `${amount.toLocaleString("cs-CZ").replace(/\s/g, " ")} Kč`;
}

export type ShiftFilter = { specialty?: string; region?: string; from?: string; to?: string; minRate?: number };

/** Filtr volných služeb pro lékaře. */
export function matchesFilter(
  shift: ShiftRate & { specialty: string; date: string; region: string },
  filter: ShiftFilter,
) {
  if (filter.specialty && shift.specialty !== filter.specialty) return false;
  if (filter.region && shift.region !== filter.region) return false;
  if (filter.from && shift.date < filter.from) return false;
  if (filter.to && shift.date > filter.to) return false;
  if (filter.minRate && hourlyRate(shift) < filter.minRate) return false;
  return true;
}

/** Odměna lékaře z ceny pro nemocnici po odečtení marže v procentech. */
export function doctorRateFrom(rate: number, marginPercent: number) {
  return Math.round((rate * (100 - marginPercent)) / 100);
}

/** Pohled lékaře: sazba služby je jeho odměna, cena pro nemocnici se nepředává. */
export function forDoctor<T extends { rate: number; doctorRate: number }>(shift: T): Omit<T, "doctorRate"> {
  const { doctorRate, ...rest } = shift;
  return { ...rest, rate: doctorRate };
}

/** Pohled nemocnice: sazba služby je cena pro nemocnici, odměna lékaře se nepředává. */
export function forHospital<T extends { doctorRate: number }>(shift: T): Omit<T, "doctorRate"> {
  const { doctorRate: _omit, ...rest } = shift; // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

type DoctorQualification = { approved: boolean; specialty: string; attested: boolean };
type ShiftRequirement = { specialty: string; attestationReq: string };

/**
 * Proč lékař službu vzít nemůže (text pro UI), nebo null, když může.
 * Vyžaduje schválený účet, stejnou odbornost a atestaci, pokud ji služba chce
 * („pod dohledem“ a „obojí“ zvládne atestovaný i neatestovaný).
 */
export function claimBlocker(doctor: DoctorQualification, shift: ShiftRequirement): string | null {
  if (!doctor.approved) return "čeká na schválení";
  if (doctor.specialty !== shift.specialty) return "jiná odbornost";
  if (shift.attestationReq === "attested" && !doctor.attested) return "vyžaduje atestaci";
  return null;
}

export type DoneShift = ShiftRate & { doctorRate: number; hospital: string; doctor: string };
/** amount = fakturace (nemocnice) nebo výplata (lékař); margin = fakturace minus výplaty za tytéž služby. */
export type SummaryRow = { name: string; shifts: number; hours: number; amount: number; margin: number };

function sumBy(rows: DoneShift[], key: "hospital" | "doctor"): SummaryRow[] {
  const map = new Map<string, SummaryRow>();
  for (const row of rows) {
    const name = row[key];
    const item = map.get(name) ?? { name, shifts: 0, hours: 0, amount: 0, margin: 0 };
    const price = shiftPay(row);
    const payout = shiftPay({ ...row, rate: row.doctorRate });
    item.shifts += 1;
    item.hours += shiftHours(row);
    item.amount += key === "hospital" ? price : payout;
    item.margin += price - payout;
    map.set(name, item);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "cs"));
}

/** Měsíční přehled z odsloužených služeb: fakturace per nemocnice, výplaty per lékař a celková marže. */
export function monthlySummary(rows: DoneShift[]) {
  const hospitals = sumBy(rows, "hospital");
  const doctors = sumBy(rows, "doctor");
  const sum = (list: SummaryRow[], key: "amount" | "margin") => list.reduce((s, r) => s + r[key], 0);
  const totals = { billing: sum(hospitals, "amount"), payouts: sum(doctors, "amount"), margin: sum(hospitals, "margin") };
  return { hospitals, doctors, totals };
}

/** CSV pro Excel (středník, BOM). */
export function toCsv(header: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
