import { doneShifts } from "@/lib/queries";
import { monthlySummary } from "@/lib/shifts";
import { monthRange } from "@/lib/month";

/** Měsíční přehled + roční hodiny lékařů (kvůli limitu ~300 h/rok). */
export async function overview(month: string) {
  const range = monthRange(month);
  const [monthRows, yearRows] = await Promise.all([
    doneShifts(range.from, range.to),
    doneShifts(range.yearFrom, range.yearTo),
  ]);
  const summary = monthlySummary(monthRows);
  const yearHours = new Map(monthlySummary(yearRows).doctors.map((d) => [d.name, d.hours]));
  return { ...summary, yearHours };
}
