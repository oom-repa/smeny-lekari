import { eq } from "drizzle-orm";
import { db } from "./db";
import { defaultDoctorRate } from "./pricing";
import { demoSeeded, doctors, hospitals, profiles, shiftClaims, shifts } from "./schema";

// Ukázková data pro nového uživatele, ať po přihlášení nekončí na volbě role a prázdném seznamu:
// bez profilu dostane roli lékaře (čeká na schválení adminem) a pár služeb ve fiktivních
// nemocnicích ze seed.sql. Lékař bez služeb dostane služby, nemocnice bez služeb pár volných.

type User = { id: string; email: string; name?: string | null };

const SEED_HOSPITAL_1 = "10000000-0000-4000-8000-000000000001";
const SEED_HOSPITAL_2 = "10000000-0000-4000-8000-000000000002";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** Služby lékaře: rezervovaná, potvrzená a odsloužená. */
const doctorShifts = () =>
  [
    { hospitalId: SEED_HOSPITAL_2, specialty: "Interna", date: inDays(11), timeFrom: "18:00", timeTo: "06:00", rate: 600, doctorRate: 500, status: "reserved" },
    { hospitalId: SEED_HOSPITAL_1, specialty: "Interna", date: inDays(4), timeFrom: "07:00", timeTo: "19:00", rate: 550, doctorRate: 450, status: "confirmed" },
    { hospitalId: SEED_HOSPITAL_2, specialty: "Interna", date: inDays(-5), timeFrom: "18:00", timeTo: "06:00", rate: 600, doctorRate: 500, status: "done" },
  ] as const;

/** Volné služby nemocnice. */
const hospitalShifts = () =>
  [
    { specialty: "Interna", date: inDays(6), timeFrom: "18:00", timeTo: "06:00", rate: 600 },
    { specialty: "Chirurgie", date: inDays(9), timeFrom: "07:00", timeTo: "19:00", rate: 520 },
    { specialty: "LSPP", date: inDays(13), timeFrom: "08:00", timeTo: "20:00", rate: 480 },
  ] as const;

const shiftDefaults = { attestationReq: "both", position: 1, rateType: "hour", note: "Ukázková služba" } as const;

/** Založí uživateli ukázková data, pokud ještě žádná nedostal a nemá vlastní. Idempotentní. */
export async function ensureDemoData(user: User) {
  try {
    const [done] = await db().select().from(demoSeeded).where(eq(demoSeeded.userId, user.id));
    if (done) return;
    await db().transaction(async (tx) => {
      // Primární klíč demo_seeded: souběžný požadavek tu počká a pak nic nevloží.
      const marked = await tx.insert(demoSeeded).values({ userId: user.id }).onConflictDoNothing().returning();
      if (!marked.length) return;

      const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, user.id));
      if (!profile) {
        await tx.insert(profiles).values({ userId: user.id, role: "doctor", email: user.email });
        await tx.insert(doctors).values({
          userId: user.id,
          name: user.name || "MUDr. Ukázkový lékař",
          specialty: "Interna",
          attested: true,
          attestedYear: 2014,
          phone: "+420 700 000 000",
          email: user.email,
          city: "Praha",
          note: "Ukázkový profil, upravte si ho.",
          termsAccepted: true,
          approved: false,
        });
      }
      const role = profile?.role ?? "doctor";

      if (role === "doctor") {
        const [doctor] = await tx.select().from(doctors).where(eq(doctors.userId, user.id));
        if (!doctor) return;
        const [claim] = await tx.select().from(shiftClaims).where(eq(shiftClaims.doctorId, doctor.id)).limit(1);
        if (claim) return;
        for (const s of doctorShifts()) {
          const [shift] = await tx.insert(shifts).values({ ...shiftDefaults, ...s }).returning({ id: shifts.id });
          await tx.insert(shiftClaims).values({ shiftId: shift.id, doctorId: doctor.id, status: "active" });
        }
      }

      if (role === "hospital") {
        const [hospital] = await tx.select().from(hospitals).where(eq(hospitals.userId, user.id));
        if (!hospital) return;
        const [own] = await tx.select().from(shifts).where(eq(shifts.hospitalId, hospital.id)).limit(1);
        if (own) return;
        await tx.insert(shifts).values(hospitalShifts().map((s) => ({ ...shiftDefaults, ...s, doctorRate: defaultDoctorRate(s.rate), hospitalId: hospital.id, status: "free" as const })));
      }
    });
  } catch (error) {
    console.error("Ukázková data se nepodařilo založit", error); // appka funguje i bez nich
  }
}
