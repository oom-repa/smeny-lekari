import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "./db";
import { DEMO_EMAILS, demoAccount } from "./demo-account";
import { ensureDemoProfile, ensureDemoUsers } from "./demo-users";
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
    await ensureDemoAccount(user);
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

/**
 * Demo účty (lib/demo-account.ts) mají roli danou v kódu: lékař (předem schválený), nemocnice,
 * provozovatel. Profil zakládá už build (lib/demo-users.ts); tady je pojistka po denní obnově.
 */
async function ensureDemoAccount(user: User) {
  const account = demoAccount(user.email);
  if (!account) return;
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await ensureDemoProfile(client, user.id, account);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Obnova ukázkových dat (denně Vercel cron přes app/api/demo-reset, kdykoli tlačítko „Přegenerovat demo data“): smaže, co nadělaly demo účty,
 * vrátí fiktivní data ze seed.sql do výchozího stavu a demo účtům založí profil a ukázková data znovu.
 * Skutečné účty a jejich data zůstanou; služby skutečných nemocnic, které si vzal demo lékař, se uvolní.
 */
export async function resetDemoData() {
  const seedSql = await readFile(path.join(process.cwd(), "seed.sql"), "utf8");
  const demoUsers = await db()
    .select({ id: profiles.userId, email: profiles.email })
    .from(profiles)
    .where(inArray(profiles.email, DEMO_EMAILS));
  const ids = demoUsers.map((u) => u.id);

  await db().transaction(async (tx) => {
    if (ids.length) {
      const userIds = sql.join(ids.map((id) => sql`${id}`), sql`, `);
      const demoDoctors = sql`(SELECT id FROM doctors WHERE user_id IN (${userIds}))`;
      const demoHospitals = sql`(SELECT id FROM hospitals WHERE user_id IN (${userIds}))`;
      // Služby skutečných nemocnic, které si vzal demo lékař, se vrátí mezi volné.
      await tx.execute(sql`
        UPDATE shifts SET status = 'free'
        WHERE status IN ('reserved', 'confirmed')
          AND id IN (SELECT shift_id FROM shift_claims WHERE status = 'active' AND doctor_id IN ${demoDoctors})
          AND hospital_id NOT IN (SELECT id FROM hospitals WHERE user_id LIKE 'seed-%' OR user_id IN (${userIds}))`);
      // Služby demo nemocnice a ukázkové služby demo lékaře (seed služby se jen obnoví níž).
      await tx.execute(sql`
        CREATE TEMP TABLE demo_doomed ON COMMIT DROP AS
        SELECT s.id FROM shifts s JOIN hospitals h ON h.id = s.hospital_id
        WHERE s.hospital_id IN ${demoHospitals}
           OR (h.user_id LIKE 'seed-%' AND s.id::text NOT LIKE '30000000-%'
               AND s.id IN (SELECT shift_id FROM shift_claims WHERE doctor_id IN ${demoDoctors}))`);
      await tx.execute(sql`
        DELETE FROM shift_claims
        WHERE shift_id IN (SELECT id FROM demo_doomed) OR doctor_id IN ${demoDoctors}`);
      await tx.execute(sql`DELETE FROM shifts WHERE id IN (SELECT id FROM demo_doomed)`);
      await tx.delete(doctors).where(inArray(doctors.userId, ids));
      await tx.delete(hospitals).where(inArray(hospitals.userId, ids));
      await tx.delete(profiles).where(inArray(profiles.userId, ids));
      await tx.delete(demoSeeded).where(inArray(demoSeeded.userId, ids));
    }
    // Fiktivní data ze seedu do výchozího stavu (včetně rezervací jejich služeb).
    await tx.execute(sql.raw(seedSql));
  });

  const accounts = await recreateDemoAccounts(demoUsers);
  for (const user of accounts) await ensureDemoData(user);
  return { demoAccounts: accounts.length };
}

/**
 * Demo účty pro všechny role po obnově: s env DEMO_PASSWORD je založí / opraví v Neon Auth
 * (i ty, které dosud chyběly), jinak obnoví jen ty, které už měly profil.
 */
async function recreateDemoAccounts(existing: User[]): Promise<User[]> {
  const password = process.env.DEMO_PASSWORD;
  if (!password) return existing;
  const client = await pool().connect();
  try {
    await ensureDemoUsers(client, password);
    const { rows } = await client.query(
      `SELECT id::text AS id, lower(email) AS email, name FROM neon_auth."user" WHERE lower(email) = ANY($1)`,
      [DEMO_EMAILS],
    );
    return rows as User[];
  } catch (error) {
    console.error("Demo účty se nepodařilo obnovit", error);
    return existing;
  } finally {
    client.release();
  }
}
