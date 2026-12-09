import { requireAdmin } from "@/lib/access";
import { currentMonth } from "@/lib/month";
import { overview } from "@/lib/overview";
import { doctorWarnings, formatCzk, type SummaryRow } from "@/lib/shifts";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ mesic?: string }> }) {
  const admin = await requireAdmin();
  const month = (await searchParams).mesic || currentMonth();
  const { hospitals, doctors, totals, yearHours, dppMonthlyLimit } = await overview(month, admin);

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

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label="Fakturace nemocnicím" value={totals.billing} />
        <Stat label="Výplaty lékařům" value={totals.payouts} />
        <Stat label="Marže" value={totals.margin} highlight />
      </div>

      <h2 className="h2">Fakturace nemocnicím · {formatCzk(totals.billing)}</h2>
      <Table rows={hospitals} label="Nemocnice" amountLabel="K fakturaci" showMargin />

      <h2 className="h2">Výplaty lékařům · {formatCzk(totals.payouts)}</h2>
      <Table
        rows={doctors}
        label="Lékař"
        amountLabel="K výplatě"
        warn={(r) => {
          const hours = yearHours.get(r.name) ?? 0;
          const warnings = doctorWarnings(hours, r.amount, dppMonthlyLimit);
          return warnings.length ? `⚠ ${warnings.join(" · ")}` : `${hours} h za rok`;
        }}
      />
      {!dppMonthlyLimit && (
        <p className="mt-2 text-xs text-slate-500">Měsíční limit DPP není nastavený (env DPP_MONTHLY_LIMIT), upozornění se nezobrazuje.</p>
      )}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="card">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`text-xl font-bold ${highlight ? "text-teal-700" : ""}`}>{formatCzk(value)}</div>
    </div>
  );
}

function Table(props: {
  rows: SummaryRow[];
  label: string;
  amountLabel: string;
  showMargin?: boolean;
  warn?: (r: SummaryRow) => string;
}) {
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
            {props.showMargin && <th className="p-2 text-right">Marže</th>}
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
              {props.showMargin && <td className="p-2 text-right">{formatCzk(r.margin)}</td>}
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
