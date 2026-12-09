import { and, eq, inArray, like, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { DEMO_EMAIL, DEMO_EMAILS } from "@/lib/demo-account";
import { doctors, hospitals, profiles, shiftClaims, shifts } from "@/lib/schema";

// Veřejný demo provozovatel (`demo` / `demo`) vidí a mění jen ukázková data: fiktivní záznamy
// ze seed.sql (user_id `seed-…`) a záznamy demo účtů. Skutečné účty a data ne.

export function isPublicDemoAdmin(user: { email?: string | null }) {
  return (user.email ?? "").trim().toLowerCase() === DEMO_EMAIL;
}

/** Id a jména ukázkových nemocnic a lékařů. */
export async function demoScope() {
  const demoUsers = db().select({ userId: profiles.userId }).from(profiles).where(inArray(profiles.email, DEMO_EMAILS));
  const [hospitalRows, doctorRows] = await Promise.all([
    db()
      .select({ id: hospitals.id, name: hospitals.name })
      .from(hospitals)
      .where(or(like(hospitals.userId, "seed-%"), inArray(hospitals.userId, demoUsers))),
    db()
      .select({ id: doctors.id, name: doctors.name })
      .from(doctors)
      .where(or(like(doctors.userId, "seed-%"), inArray(doctors.userId, demoUsers))),
  ]);
  return {
    hospitalIds: new Set(hospitalRows.map((r) => r.id)),
    doctorIds: new Set(doctorRows.map((r) => r.id)),
    hospitalNames: new Set(hospitalRows.map((r) => r.name)),
    doctorNames: new Set(doctorRows.map((r) => r.name)),
  };
}

/** Demo provozovatel smí schválit jen ukázkového lékaře. */
export async function assertDemoDoctor(admin: { email?: string | null }, doctorId: string) {
  if (!isPublicDemoAdmin(admin)) return;
  const { doctorIds } = await demoScope();
  if (!doctorIds.has(doctorId)) throw new Error("Demo účet nemůže měnit skutečné lékaře");
}

/** Demo provozovatel smí měnit jen službu ukázkové nemocnice s ukázkovým lékařem (pokud je rezervovaná). */
export async function assertDemoShift(admin: { email?: string | null }, shiftId: string) {
  if (!isPublicDemoAdmin(admin)) return;
  const { hospitalIds, doctorIds } = await demoScope();
  const [row] = await db()
    .select({ hospitalId: shifts.hospitalId, doctorId: shiftClaims.doctorId })
    .from(shifts)
    .leftJoin(shiftClaims, and(eq(shiftClaims.shiftId, shifts.id), eq(shiftClaims.status, "active")))
    .where(eq(shifts.id, shiftId));
  if (!row || !hospitalIds.has(row.hospitalId) || (row.doctorId && !doctorIds.has(row.doctorId))) {
    throw new Error("Demo účet nemůže měnit skutečné služby");
  }
}
