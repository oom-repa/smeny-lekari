import { FeedbackQuestion } from "@/components/feedback";
import { ShiftInfo, StatusBadge } from "@/components/shift-info";
import { requireDoctor } from "@/lib/access";
import { doctorShifts } from "@/lib/queries";
import { formatCzk, shiftPay } from "@/lib/shifts";

export default async function MyShiftsPage({ searchParams }: { searchParams: Promise<{ vzato?: string }> }) {
  const doctor = await requireDoctor();
  const { vzato } = await searchParams;
  const rows = await doctorShifts(doctor);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = rows.filter((r) => r.shift.date >= today && ["reserved", "confirmed"].includes(r.shift.status));
  const history = rows.filter((r) => !upcoming.includes(r)).reverse();
  const earned = rows.filter((r) => r.shift.status === "done").reduce((sum, r) => sum + shiftPay(r.shift), 0);
  const expected = upcoming.reduce((sum, r) => sum + shiftPay(r.shift), 0);

  return (
    <div>
      <h1 className="h1">Moje služby</h1>
      {vzato && (
        <p className="mb-3 rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Služba je rezervovaná. Po potvrzení provozovatelem uvidíte kontakt na nemocnici.
        </p>
      )}
      {vzato && <FeedbackQuestion context="after_claim" />}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="card">
          <div className="text-sm text-slate-500">Odslouženo (orientačně)</div>
          <div className="text-xl font-bold">{formatCzk(earned)}</div>
        </div>
        <div className="card">
          <div className="text-sm text-slate-500">Nadcházející (orientačně)</div>
          <div className="text-xl font-bold">{formatCzk(expected)}</div>
        </div>
      </div>

      <h2 className="h2">Nadcházející</h2>
      <ShiftList rows={upcoming} empty="Žádné nadcházející služby." />
      <h2 className="h2">Historie</h2>
      <ShiftList rows={history} empty="Zatím nic." />
    </div>
  );
}

function ShiftList({ rows, empty }: { rows: Awaited<ReturnType<typeof doctorShifts>>; empty: string }) {
  if (rows.length === 0) return <p className="text-slate-500">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map(({ shift, hospital, contact }) => (
        <li key={shift.id} className="card flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-500">
              {hospital.name}
              {hospital.department && ` · ${hospital.department}`} · {hospital.city}
            </div>
            <ShiftInfo shift={shift} />
          </div>
          <div className="flex flex-col items-end gap-1 text-sm">
            <StatusBadge status={shift.status} />
            {contact && (
              <span className="text-right">
                {contact.name}
                <br />
                <a href={`tel:${contact.phone}`} className="text-teal-700">
                  {contact.phone}
                </a>
                <br />
                {contact.email}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
