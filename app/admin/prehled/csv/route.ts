import { requireAdmin } from "@/lib/access";
import { currentMonth } from "@/lib/month";
import { overview } from "@/lib/overview";
import { doctorWarnings, toCsv } from "@/lib/shifts";

/** CSV měsíčního přehledu: řádky nemocnic (fakturace + marže), lékařů (výplaty + upozornění) a součty. */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const month = new URL(request.url).searchParams.get("mesic") || currentMonth();
  const { hospitals, doctors, totals, yearHours, dppMonthlyLimit } = await overview(month, admin);
  const rows = [
    ...hospitals.map((r) => ["fakturace", r.name, r.shifts, r.hours, r.amount, r.margin, "", ""]),
    ...doctors.map((r) => {
      const hours = yearHours.get(r.name) ?? 0;
      return ["výplata", r.name, r.shifts, r.hours, r.amount, "", hours, doctorWarnings(hours, r.amount, dppMonthlyLimit).join(", ")];
    }),
    ["celkem fakturace", "", "", "", totals.billing, "", "", ""],
    ["celkem výplaty", "", "", "", totals.payouts, "", "", ""],
    ["celkem marže", "", "", "", totals.margin, "", "", ""],
  ];
  const csv = toCsv(["typ", "název", "služby", "hodiny", "Kč", "marže", "hodiny za rok", "upozornění"], rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="prehled-${month}.csv"`,
    },
  });
}
