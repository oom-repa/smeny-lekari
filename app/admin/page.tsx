import { approveDoctor, closeShift, confirmShift, releaseShift, setDoctorRate } from "@/app/actions";
import { ShiftInfo, StatusBadge } from "@/components/shift-info";
import { requireAdmin } from "@/lib/access";
import { allShifts, claimedShifts, pendingDoctors } from "@/lib/queries";
import { formatCzk, formatDate, formatTime, shiftPay } from "@/lib/shifts";
import { demoScope, isPublicDemoAdmin } from "@/lib/demo-guard";
import { RegenerateDemoButton } from "@/components/regenerate-demo-button";

export default async function AdminPage() {
  const admin = await requireAdmin();
  const [allDoctors, allReserved, allConfirmed, everyShift] = await Promise.all([
    pendingDoctors(),
    claimedShifts(["reserved"]),
    claimedShifts(["confirmed"]),
    allShifts(),
  ]);
  // Veřejný demo provozovatel vidí jen ukázková data (seed + demo účty), ne skutečné lékaře a nemocnice.
  const scope = isPublicDemoAdmin(admin) ? await demoScope() : null;
  const inScope = (hospitalId: string, doctorId?: string | null) =>
    !scope || (scope.hospitalIds.has(hospitalId) && (!doctorId || scope.doctorIds.has(doctorId)));
  const doctors = allDoctors.filter((d) => !scope || scope.doctorIds.has(d.id));
  const reserved = allReserved.filter((r) => inScope(r.hospital.id, r.doctor.id));
  const confirmed = allConfirmed.filter((r) => inScope(r.hospital.id, r.doctor.id));
  const shifts = everyShift.filter((r) => inScope(r.shift.hospitalId) && (!scope || !r.doctor || scope.doctorNames.has(r.doctor)));
  const today = new Date().toISOString().slice(0, 10);
  const toClose = confirmed.filter((r) => r.shift.date <= today);

  return (
    <div>
      <h1 className="h1">Provozovatel</h1>

      <div className="card flex flex-col gap-2">
        <p className="text-sm text-slate-600">
          Ukázková data po testování a ukázkách vrátíte do výchozího stavu: smažou se a nahraje se výchozí sada včetně
          demo účtů pro všechny role, s termíny podle dnešního dne. Skutečné účty a jejich data zůstanou.
        </p>
        <RegenerateDemoButton />
      </div>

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
              <ShiftInfo shift={shift} doctorRate={shift.doctorRate} />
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
              <ShiftInfo shift={shift} doctorRate={shift.doctorRate} />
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
              <th className="p-2 text-right">Cena pro nemocnici</th>
              <th className="p-2">Odměna lékaře</th>
              <th className="p-2 text-right">Marže</th>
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
                <td className="p-2 text-right whitespace-nowrap">
                  {formatCzk(shift.rate)}
                  {shift.rateType === "hour" ? "/h" : " fix"}
                </td>
                <td className="p-2">
                  <form action={setDoctorRate.bind(null, shift.id)} className="flex items-center gap-1">
                    <input
                      name="doctorRate"
                      type="number"
                      min={0}
                      defaultValue={shift.doctorRate}
                      aria-label="Odměna lékaře"
                      className="w-24 rounded border border-slate-300 px-2 py-1 text-right"
                    />
                    <span className="text-slate-500">{shift.rateType === "hour" ? "/h" : "fix"}</span>
                    <button className="btn px-2 py-1 text-xs">Uložit</button>
                  </form>
                </td>
                <td className="p-2 text-right whitespace-nowrap">
                  {formatCzk(shiftPay(shift) - shiftPay({ ...shift, rate: shift.doctorRate }))}
                </td>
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
