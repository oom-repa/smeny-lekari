import { requireAdmin } from "@/lib/access";
import { currentMonth } from "@/lib/month";
import { overview } from "@/lib/overview";
import { toCsv } from "@/lib/shifts";

/** CSV měsíčního přehledu: řádky nemocnic (fakturace) a lékařů (výplaty). */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const month = new URL(request.url).searchParams.get("mesic") || currentMonth();
  const { hospitals, doctors, yearHours } = await overview(month, admin);
  const rows = [
    ...hospitals.map((r) => ["fakturace", r.name, r.shifts, r.hours, r.amount, ""]),
    ...doctors.map((r) => ["výplata", r.name, r.shifts, r.hours, r.amount, yearHours.get(r.name) ?? 0]),
  ];
  const csv = toCsv(["typ", "název", "služby", "hodiny", "Kč", "hodiny za rok"], rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="prehled-${month}.csv"`,
    },
  });
}
