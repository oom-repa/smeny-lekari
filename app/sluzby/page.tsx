import Link from "next/link";
import { claimShift } from "@/app/actions";
import { DemandForm } from "@/components/feedback";
import { ShiftInfo } from "@/components/shift-info";
import { requireDoctor } from "@/lib/access";
import { freeShifts } from "@/lib/queries";
import { REGIONS, SPECIALTIES, claimBlocker, matchesFilter } from "@/lib/shifts";

type Params = { specialty?: string; region?: string; from?: string; to?: string; minRate?: string; obsazeno?: string; nelze?: string };

/** Volné služby pro lékaře: filtr + „Vzít službu“ jedním klikem (mobil na prvním místě). */
export default async function FreeShiftsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const doctor = await requireDoctor();
  const params = await searchParams;
  const filter = { ...params, minRate: Number(params.minRate) || undefined };
  const rows = (await freeShifts()).filter((r) => matchesFilter({ ...r.shift, region: r.region }, filter));

  return (
    <div>
      <h1 className="h1">Volné služby</h1>
      {!doctor.approved && (
        <p className="mb-3 rounded bg-amber-50 p-3 text-sm text-amber-800">
          Váš účet čeká na ověření. Volné služby vidíte, brát je budete moct po schválení.
        </p>
      )}
      {params.nelze && (
        <p className="mb-3 rounded bg-rose-50 p-3 text-sm text-rose-800">
          Tuto službu vzít nemůžete: vyžaduje schválený účet, stejnou odbornost a případně atestaci.
        </p>
      )}
      {params.obsazeno && (
        <p className="mb-3 rounded bg-rose-50 p-3 text-sm text-rose-800">Tuto službu si mezitím vzal někdo jiný.</p>
      )}

      <form className="card mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <select name="specialty" defaultValue={params.specialty ?? ""} className="input" aria-label="Odbornost">
          <option value="">Všechny odbornosti</option>
          {SPECIALTIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select name="region" defaultValue={params.region ?? ""} className="input" aria-label="Kraj">
          <option value="">Všechny kraje</option>
          {REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <input name="from" type="date" defaultValue={params.from} className="input" aria-label="Od data" />
        <input name="to" type="date" defaultValue={params.to} className="input" aria-label="Do data" />
        <input name="minRate" type="number" placeholder="Min. Kč/h" defaultValue={params.minRate} className="input" />
        <div className="col-span-2 flex gap-2 sm:col-span-5">
          <button className="btn-primary">Filtrovat</button>
          <Link href="/sluzby" className="btn">
            Zrušit filtr
          </Link>
        </div>
      </form>

      {rows.length === 0 && <DemandForm filter={describeFilter(params)} />}
      <ul className="flex flex-col gap-3">
        {rows.map(({ shift, hospital, department, city }) => (
          <li key={shift.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium text-slate-500">
                {hospital}
                {department && ` · ${department}`} · {city}
              </div>
              <ShiftInfo shift={shift} />
            </div>
            {claimBlocker(doctor, shift) ? (
              <span className="rounded bg-slate-100 px-3 py-2 text-center text-sm text-slate-600">
                {claimBlocker(doctor, shift)}
              </span>
            ) : (
              <form action={claimShift.bind(null, shift.id)}>
                <button className="btn-primary w-full py-3 text-base sm:w-auto">Vzít službu</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Předvyplnění poptávky z aktuálního filtru (odbornost, kraj, termín, sazba). */
function describeFilter(p: Params) {
  const dates = p.from || p.to ? `${p.from ?? "…"} až ${p.to ?? "…"}` : "";
  return [p.specialty, p.region, dates, p.minRate && `od ${p.minRate} Kč/h`].filter(Boolean).join(", ");
}
