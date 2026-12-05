import { createShift } from "@/app/actions";
import { requireHospital } from "@/lib/access";
import { ATTESTATION_LABELS, SPECIALTIES } from "@/lib/shifts";

export default async function NewShiftPage() {
  await requireHospital();
  return (
    <form action={createShift} className="mx-auto flex max-w-md flex-col gap-3">
      <h1 className="h1">Vypsat službu</h1>
      <label className="label">
        Odbornost
        <select name="specialty" className="input">
          {SPECIALTIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Atestace
          <select name="attestationReq" className="input">
            {Object.entries(ATTESTATION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Pozice
          <select name="position" className="input">
            <option value="1">1. lékař</option>
            <option value="2">2. lékař</option>
          </select>
        </label>
      </div>
      <label className="label">
        Datum (začátek služby)
        <input name="date" type="date" required className="input" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Od
          <input name="timeFrom" type="time" required defaultValue="18:00" className="input" />
        </label>
        <label className="label">
          Do (i přes půlnoc)
          <input name="timeTo" type="time" required defaultValue="06:00" className="input" />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Sazba
          <select name="rateType" className="input">
            <option value="hour">Kč / hod</option>
            <option value="fixed">fix za službu</option>
          </select>
        </label>
        <label className="label">
          Částka (Kč)
          <input name="rate" type="number" min={1} required className="input" />
        </label>
      </div>
      <label className="label">
        Poznámka
        <textarea name="note" rows={2} className="input" />
      </label>
      <button className="btn-primary py-2">Vypsat</button>
    </form>
  );
}
