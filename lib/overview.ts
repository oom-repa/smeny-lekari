import { demoScope, isPublicDemoAdmin } from "@/lib/demo-guard";
import { doneShifts } from "@/lib/queries";
import { monthlySummary } from "@/lib/shifts";
import { monthRange } from "@/lib/month";
import { dppMonthlyLimit } from "@/lib/pricing";

/** Měsíční přehled + roční hodiny lékařů (kvůli limitu ~300 h/rok) a měsíční limit DPP. */
export async function overview(month: string, admin?: { email?: string | null }) {
  const range = monthRange(month);
  const [allMonthRows, allYearRows, scope] = await Promise.all([
    doneShifts(range.from, range.to),
    doneShifts(range.yearFrom, range.yearTo),
    admin && isPublicDemoAdmin(admin) ? demoScope() : null,
  ]);
  // Veřejný demo provozovatel vidí jen ukázková data (seed + demo účty).
  const inScope = (r: { hospital: string; doctor: string }) =>
    !scope || (scope.hospitalNames.has(r.hospital) && scope.doctorNames.has(r.doctor));
  const monthRows = allMonthRows.filter(inScope);
  const yearRows = allYearRows.filter(inScope);
  const summary = monthlySummary(monthRows);
  const yearHours = new Map(monthlySummary(yearRows).doctors.map((d) => [d.name, d.hours]));
  return { ...summary, yearHours, dppMonthlyLimit: dppMonthlyLimit() };
}
