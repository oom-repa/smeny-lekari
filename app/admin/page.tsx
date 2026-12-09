import { approveDoctor, closeShift, confirmShift, releaseShift } from "@/app/actions";
import { ShiftInfo, StatusBadge } from "@/components/shift-info";
import { requireAdmin } from "@/lib/access";
import { allShifts, claimedShifts, pendingDoctors } from "@/lib/queries";
import { formatDate, formatTime } from "@/lib/shifts";

export default async function AdminPage() {
  await requireAdmin();
  const [doctors, reserved, confirmed, shifts] = await Promise.all([
    pendingDoctors(),
    claimedShifts(["reserved"]),
    claimedShifts(["confirmed"]),
    allShifts(),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const toClose = confirmed.filter((r) => r.shift.date <= today);

  return (
    <div>
      <h1 className="h1">Provozovatel</h1>

      <h2 className="h2">Lékaři ke schválení ({doctors.length})</h2>
      {doctors.length === 0 && <p className="text-slate-500">Nikdo nečeká.</p>}
      <ul className="flex flex-col gap-2">
        {doctors.map((d) => (
          <li key={d.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-semibold">{d.name}</div>
              {d.specialty} · {d.attested ? `atestace ${d.attestedYear ?? ""}` : "bez atestace"} · {d.city} · {d.phone} ·{" "}
              {d.email}
              {d.note && <div className="text-slate-500">{d.note}</div>}
            </div>
            <form action={approveDoctor.bind(null, d.id)}>
              <button className="btn-primary">Schválit</button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="h2">Rezervace k potvrzení ({reserved.length})</h2>
      {reserved.length === 0 && <p className="text-slate-500">Nic nečeká.</p>}
      <ul className="flex flex-col gap-2">
        {reserved.map(({ shift, doctor, hospital }) => (
          <li key={shift.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-500">{hospital.name}</div>
              <ShiftInfo shift={shift} />
              <div className="text-sm">
                Lékař: <b>{doctor.name}</b> ({doctor.specialty})
                {!doctor.approved && <span className="ml-2 text-amber-700">neschválený – nejdřív schvalte</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <form action={confirmShift.bind(null, shift.id)}>
                <button disabled={!doctor.approved} className="btn-primary">
                  Potvrdit
                </button>
              </form>
              <form action={releaseShift.bind(null, shift.id)}>
                <button className="btn">Vrátit mezi volné</button>
              </form>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="h2">Po termínu – proběhla služba? ({toClose.length})</h2>
      {toClose.length === 0 && <p className="text-slate-500">Nic k uzavření.</p>}
      <ul className="flex flex-col gap-2">
        {toClose.map(({ shift, doctor, hospital }) => (
          <li key={shift.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-500">
                {hospital.name} · {doctor.name}
              </div>
              <ShiftInfo shift={shift} />
            </div>
            <div className="flex gap-2">
              <form action={closeShift.bind(null, shift.id, "done")}>
                <button className="btn-primary">Odslouženo</button>
              </form>
              <form action={closeShift.bind(null, shift.id, "missed")}>
                <button className="btn">Neproběhlo</button>
              </form>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="h2">Všechny služby</h2>
      <div className="overflow-x-auto">
        <table className="w-full bg-white text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="p-2">Termín</th>
              <th className="p-2">Nemocnice</th>
              <th className="p-2">Odbornost</th>
              <th className="p-2">Lékař</th>
              <th className="p-2">Stav</th>
            </tr>
          </thead>
          <tbody>
            {shifts.map(({ shift, hospital, doctor }) => (
              <tr key={shift.id} className="border-t border-slate-100">
                <td className="p-2 whitespace-nowrap">
                  {formatDate(shift.date)} {formatTime(shift.timeFrom)}–{formatTime(shift.timeTo)}
                </td>
                <td className="p-2">{hospital}</td>
                <td className="p-2">{shift.specialty}</td>
                <td className="p-2">{doctor ?? "–"}</td>
                <td className="p-2">
                  <StatusBadge status={shift.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
