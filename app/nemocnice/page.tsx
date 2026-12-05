import Link from "next/link";
import { cancelShift } from "@/app/actions";
import { ShiftInfo, StatusBadge } from "@/components/shift-info";
import { requireHospital } from "@/lib/access";
import { hospitalShifts } from "@/lib/queries";

export default async function HospitalPage() {
  const hospital = await requireHospital();
  const rows = await hospitalShifts(hospital.id);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {hospital.name} <span className="font-normal text-slate-500">{hospital.department}</span>
        </h1>
        <Link href="/nemocnice/nova" className="btn-primary">
          + Vypsat službu
        </Link>
      </div>
      {rows.length === 0 && <p className="text-slate-500">Zatím žádné služby.</p>}
      <ul className="flex flex-col gap-3">
        {rows.map(({ shift, doctor }) => (
          <li key={shift.id} className="card flex flex-wrap items-start justify-between gap-3">
            <ShiftInfo shift={shift} />
            <div className="flex flex-col items-end gap-2 text-sm">
              <StatusBadge status={shift.status} />
              {shift.status === "reserved" && <span className="text-slate-500">Čeká na potvrzení provozovatelem</span>}
              {doctor && (
                <span className="text-right">
                  {doctor.name} ({doctor.specialty})
                  <br />
                  <a href={`tel:${doctor.phone}`} className="text-teal-700">
                    {doctor.phone}
                  </a>
                </span>
              )}
              {["free", "reserved", "confirmed"].includes(shift.status) && (
                <form action={cancelShift.bind(null, shift.id)}>
                  <button className="text-xs text-rose-700 hover:underline">Zrušit službu</button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
