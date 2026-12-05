import Link from "next/link";
import { eq } from "drizzle-orm";
import { saveDoctor, saveHospital } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/access";
import { db } from "@/lib/db";
import { doctors, hospitals, type Doctor, type Hospital } from "@/lib/schema";
import { REGIONS, SPECIALTIES } from "@/lib/shifts";

// Po registraci si uživatel zvolí, jestli je nemocnice, nebo lékař; tady pak profil i upravuje.
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const role = profile?.role ?? (await searchParams).role;

  if (role === "admin") return <p>Admin nemá profil.</p>;

  if (role === "hospital") {
    const [hospital] = await db().select().from(hospitals).where(eq(hospitals.userId, user.id));
    return <HospitalForm hospital={hospital} email={user.email} />;
  }
  if (role === "doctor") {
    const [doctor] = await db().select().from(doctors).where(eq(doctors.userId, user.id));
    return <DoctorForm doctor={doctor} />;
  }

  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="h1">Kdo jste?</h1>
      <div className="flex flex-col gap-3">
        <Link href="/profil?role=doctor" className="btn-primary py-3 text-base">
          Jsem lékař – chci brát služby
        </Link>
        <Link href="/profil?role=hospital" className="btn py-3 text-base">
          Jsme nemocnice – vypisujeme služby
        </Link>
      </div>
    </div>
  );
}

function HospitalForm({ hospital, email }: { hospital?: Hospital; email: string }) {
  return (
    <form action={saveHospital} className="mx-auto flex max-w-md flex-col gap-3">
      <h1 className="h1">Profil nemocnice</h1>
      <label className="label">
        Název nemocnice
        <input name="name" required defaultValue={hospital?.name} className="input" />
      </label>
      <label className="label">
        Oddělení
        <input name="department" defaultValue={hospital?.department} className="input" />
      </label>
      <label className="label">
        Kontaktní osoba
        <input name="contactName" required defaultValue={hospital?.contactName} className="input" />
      </label>
      <label className="label">
        Telefon
        <input name="phone" type="tel" required defaultValue={hospital?.phone} className="input" />
      </label>
      <label className="label">
        Kontaktní e-mail
        <input name="email" type="email" defaultValue={hospital?.email ?? email} className="input" />
      </label>
      <label className="label">
        Město
        <input name="city" required defaultValue={hospital?.city} className="input" />
      </label>
      <label className="label">
        Kraj
        <select name="region" required defaultValue={hospital?.region} className="input">
          {REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <button className="btn-primary py-2">Uložit</button>
    </form>
  );
}

function DoctorForm({ doctor }: { doctor?: Doctor }) {
  return (
    <form action={saveDoctor} className="mx-auto flex max-w-md flex-col gap-3">
      <h1 className="h1">Profil lékaře</h1>
      {doctor && !doctor.approved && (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
          Čekáte na ověření provozovatelem. Služby už můžete brát, kontakty uvidíte po schválení.
        </p>
      )}
      <label className="label">
        Jméno a titul
        <input name="name" required defaultValue={doctor?.name} placeholder="MUDr. Jana Nováková" className="input" />
      </label>
      <label className="label">
        Odbornost
        <select name="specialty" required defaultValue={doctor?.specialty} className="input">
          {SPECIALTIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-3">
        <label className="flex items-center gap-2 pb-2 text-sm font-medium">
          <input name="attested" type="checkbox" defaultChecked={doctor?.attested} /> Mám atestaci
        </label>
        <label className="label flex-1">
          Rok atestace
          <input name="attestedYear" type="number" min={1970} max={2100} defaultValue={doctor?.attestedYear ?? ""} className="input" />
        </label>
      </div>
      <label className="label">
        Telefon
        <input name="phone" type="tel" required defaultValue={doctor?.phone} className="input" />
      </label>
      <label className="label">
        Město
        <input name="city" required defaultValue={doctor?.city} className="input" />
      </label>
      <label className="label">
        Poznámka
        <textarea name="note" rows={2} defaultValue={doctor?.note} className="input" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input name="terms" type="checkbox" required defaultChecked={doctor?.termsAccepted} /> Souhlasím s podmínkami
      </label>
      <button className="btn-primary py-2">Uložit</button>
    </form>
  );
}
