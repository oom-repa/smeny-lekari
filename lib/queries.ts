import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { doctors, feedback, hospitals, shiftClaims, shifts } from "@/lib/schema";
import { forDoctor, forHospital } from "@/lib/shifts";

// Každý dotaz vrací jen to, co daná role smí vidět (kontakty až po potvrzení adminem,
// lékař jen svou odměnu, nemocnice jen svou cenu).

const activeClaim = and(eq(shiftClaims.shiftId, shifts.id), eq(shiftClaims.status, "active"));
const revealed = ["confirmed", "done", "missed"] as const;

/** Volné budoucí služby pro lékaře – bez kontaktů nemocnice, se sazbou = odměnou lékaře. */
export async function freeShifts() {
  const rows = await db()
    .select({
      shift: shifts,
      hospital: hospitals.name,
      department: hospitals.department,
      city: hospitals.city,
      region: hospitals.region,
    })
    .from(shifts)
    .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
    .where(and(eq(shifts.status, "free"), gte(shifts.date, sql`current_date`)))
    .orderBy(asc(shifts.date), asc(shifts.timeFrom));
  return rows.map((r) => ({ ...r, shift: forDoctor(r.shift) }));
}

/** Služby nemocnice; lékaře (jméno, odbornost, telefon) ukáže až po potvrzení. */
export async function hospitalShifts(hospitalId: string) {
  const rows = await db()
    .select({ shift: shifts, doctor: doctors })
    .from(shifts)
    .leftJoin(shiftClaims, activeClaim)
    .leftJoin(doctors, eq(doctors.id, shiftClaims.doctorId))
    .where(eq(shifts.hospitalId, hospitalId))
    .orderBy(desc(shifts.date));
  return rows.map(({ shift, doctor }) => ({
    shift: forHospital(shift),
    doctor:
      doctor && (revealed as readonly string[]).includes(shift.status)
        ? { name: doctor.name, specialty: doctor.specialty, phone: doctor.phone, email: doctor.email }
        : null,
  }));
}

/** Služby, které si lékař vzal; kontakt nemocnice jen po potvrzení a schválení lékaře. */
export async function doctorShifts(doctor: { id: string; approved: boolean }) {
  const rows = await db()
    .select({ shift: shifts, hospital: hospitals })
    .from(shiftClaims)
    .innerJoin(shifts, eq(shifts.id, shiftClaims.shiftId))
    .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
    .where(and(eq(shiftClaims.doctorId, doctor.id), eq(shiftClaims.status, "active")))
    .orderBy(asc(shifts.date));
  return rows.map(({ shift, hospital }) => ({
    shift: forDoctor(shift),
    hospital: { name: hospital.name, department: hospital.department, city: hospital.city },
    contact:
      doctor.approved && (revealed as readonly string[]).includes(shift.status)
        ? { name: hospital.contactName, phone: hospital.phone, email: hospital.email }
        : null,
  }));
}

// --- Admin (vidí vše) ---

export function pendingDoctors() {
  return db().select().from(doctors).where(eq(doctors.approved, false)).orderBy(asc(doctors.createdAt));
}

/** Služby s aktivní rezervací ve zvolených stavech, s lékařem a nemocnicí. */
export function claimedShifts(statuses: ("reserved" | "confirmed")[]) {
  return db()
    .select({ shift: shifts, doctor: doctors, hospital: hospitals })
    .from(shifts)
    .innerJoin(shiftClaims, activeClaim)
    .innerJoin(doctors, eq(doctors.id, shiftClaims.doctorId))
    .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
    .where(inArray(shifts.status, statuses))
    .orderBy(asc(shifts.date));
}

export function allShifts() {
  return db()
    .select({ shift: shifts, hospital: hospitals.name, doctor: doctors.name })
    .from(shifts)
    .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
    .leftJoin(shiftClaims, activeClaim)
    .leftJoin(doctors, eq(doctors.id, shiftClaims.doctorId))
    .orderBy(desc(shifts.date));
}

/** Odsloužené služby v intervalu [from, to) – podklad pro měsíční přehled. */
export function doneShifts(from: string, to: string) {
  return db()
    .select({
      timeFrom: shifts.timeFrom,
      timeTo: shifts.timeTo,
      rateType: shifts.rateType,
      rate: shifts.rate,
      doctorRate: shifts.doctorRate,
      hospital: hospitals.name,
      doctor: doctors.name,
    })
    .from(shifts)
    .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
    .innerJoin(shiftClaims, activeClaim)
    .innerJoin(doctors, eq(doctors.id, shiftClaims.doctorId))
    .where(and(eq(shifts.status, "done"), gte(shifts.date, from), lt(shifts.date, to)));
}

/** Zpětná vazba a poptávky, nejnovější nahoře. */
export function allFeedback() {
  return db().select().from(feedback).orderBy(desc(feedback.createdAt)).limit(200);
}
