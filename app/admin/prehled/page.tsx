import { requireAdmin } from "@/lib/access";
import { currentMonth } from "@/lib/month";
import { overview } from "@/lib/overview";
import { YEARLY_HOURS_LIMIT, formatCzk, type SummaryRow } from "@/lib/shifts";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ mesic?: string }> }) {
  const admin = await requireAdmin();
  const month = (await searchParams).mesic || currentMonth();
  const { hospitals, doctors, yearHours } = await overview(month, admin);
  const total = (rows: SummaryRow[]) => rows.reduce((s, r) => s + r.amount, 0);

  return (
    <div>
      <h1 className="h1">Měsíční přehled</h1>
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <input name="mesic" type="month" defaultValue={month} className="input w-auto" />
        <button className="btn">Zobrazit</button>
        <a href={`/admin/prehled/csv?mesic=${month}`} className="btn-primary ml-auto">
          Export CSV
        </a>
      </form>
      <p className="text-sm text-slate-500">Počítají se odsloužené služby podle data začátku.</p>

      <h2 className="h2">Fakturace nemocnicím · {formatCzk(total(hospitals))}</h2>
      <Table rows={hospitals} label="Nemocnice" amountLabel="K fakturaci" />

      <h2 className="h2">Výplaty lékařům · {formatCzk(total(doctors))}</h2>
      <Table
        rows={doctors}
        label="Lékař"
        amountLabel="K výplatě"
        warn={(r) => {
          const hours = yearHours.get(r.name) ?? 0;
          return hours > YEARLY_HOURS_LIMIT ? `⚠ ${hours} h za rok (limit ${YEARLY_HOURS_LIMIT} h)` : `${hours} h za rok`;
        }}
      />
    </div>
  );
}

function Table(props: { rows: SummaryRow[]; label: string; amountLabel: string; warn?: (r: SummaryRow) => string }) {
  if (props.rows.length === 0) return <p className="text-slate-500">V tomto měsíci nic odslouženo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full bg-white text-sm">
        <thead className="text-left text-slate-500">
          <tr>
            <th className="p-2">{props.label}</th>
            <th className="p-2 text-right">Služby</th>
            <th className="p-2 text-right">Hodiny</th>
            <th className="p-2 text-right">{props.amountLabel}</th>
            {props.warn && <th className="p-2">Rok</th>}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr key={r.name} className="border-t border-slate-100">
              <td className="p-2">{r.name}</td>
              <td className="p-2 text-right">{r.shifts}</td>
              <td className="p-2 text-right">{r.hours}</td>
              <td className="p-2 text-right font-semibold">{formatCzk(r.amount)}</td>
              {props.warn && (
                <td className={`p-2 ${props.warn(r).startsWith("⚠") ? "font-semibold text-rose-700" : "text-slate-500"}`}>
                  {props.warn(r)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
