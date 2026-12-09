import { doctorRateFrom } from "./shifts";

/** Výchozí marže provozovatele v procentech z env `MARGIN_PERCENT` (prázdné = 0). */
export function marginPercent() {
  const value = Number(process.env.MARGIN_PERCENT);
  return Number.isFinite(value) && value > 0 && value < 100 ? value : 0;
}

/** Výchozí odměna lékaře pro novou službu: cena minus nastavená marže. */
export function defaultDoctorRate(rate: number) {
  return doctorRateFrom(rate, marginPercent());
}

/** Měsíční limit výdělku na DPP v Kč z env `DPP_MONTHLY_LIMIT` (prázdné = bez upozornění). */
export function dppMonthlyLimit() {
  const value = Number(process.env.DPP_MONTHLY_LIMIT);
  return Number.isFinite(value) && value > 0 ? value : null;
}
