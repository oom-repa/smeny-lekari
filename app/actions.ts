"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { assertDemoDoctor, assertDemoShift } from "@/lib/demo-guard";
import { redirect } from "next/navigation";
import { getProfile, requireAdmin, requireDoctor, requireHospital } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_EMAIL } from "@/lib/demo-account";
import { resetDemoData } from "@/lib/demo-data";
import { defaultDoctorRate } from "@/lib/pricing";
import { claimBlocker } from "@/lib/shifts";
import { doctors, hospitals, profiles, shiftClaims, shifts } from "@/lib/schema";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

// --- Profil (po registraci si uživatel zvolí roli nemocnice / lékař) ---

async function setRole(role: "hospital" | "doctor") {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (profile && profile.role !== role) throw new Error("Účet už má jinou roli");
  if (!profile) await db().insert(profiles).values({ userId: user.id, role, email: user.email });
  return user;
}

export async function saveHospital(form: FormData) {
  const user = await setRole("hospital");
  const values = {
    name: text(form, "name"),
    department: text(form, "department"),
    contactName: text(form, "contactName"),
    phone: text(form, "phone"),
    email: text(form, "email") || user.email,
    city: text(form, "city"),
    region: text(form, "region"),
  };
  await db()
    .insert(hospitals)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: hospitals.userId, set: values });
  redirect("/nemocnice");
}

export async function saveDoctor(form: FormData) {
  const user = await setRole("doctor");
  const attested = form.get("attested") === "on";
  const values = {
    name: text(form, "name"),
    specialty: text(form, "specialty"),
    attested,
    attestedYear: attested ? Number(form.get("attestedYear")) || null : null,
    phone: text(form, "phone"),
    email: user.email,
    city: text(form, "city"),
    note: text(form, "note"),
    termsAccepted: form.get("terms") === "on",
  };
  await db()
    .insert(doctors)
    .values({ userId: user.id, approved: false, ...values })
    .onConflictDoUpdate({ target: doctors.userId, set: values });
  redirect("/sluzby");
}

// --- Nemocnice ---

export async function createShift(form: FormData) {
  const hospital = await requireHospital();
  const rate = Number(form.get("rate"));
  await db()
    .insert(shifts)
    .values({
      hospitalId: hospital.id,
      specialty: text(form, "specialty"),
      attestationReq: text(form, "attestationReq") as "attested" | "supervised" | "both",
      position: Number(form.get("position")),
      date: text(form, "date"),
      timeFrom: text(form, "timeFrom"),
      timeTo: text(form, "timeTo"),
      rateType: text(form, "rateType") as "hour" | "fixed",
      rate,
      doctorRate: defaultDoctorRate(rate),
      note: text(form, "note"),
      status: "free",
    });
  redirect("/nemocnice?vypsano=1");
}

export async function cancelShift(shiftId: string) {
  const hospital = await requireHospital();
  await db().transaction(async (tx) => {
    const cancelled = await tx
      .update(shifts)
      .set({ status: "cancelled" })
      .where(
        and(eq(shifts.id, shiftId), eq(shifts.hospitalId, hospital.id), inArray(shifts.status, ["free", "reserved", "confirmed"])),
      )
      .returning({ id: shifts.id });
    if (cancelled.length) {
      await tx
        .update(shiftClaims)
        .set({ status: "cancelled" })
        .where(and(eq(shiftClaims.shiftId, shiftId), eq(shiftClaims.status, "active")));
    }
  });
  revalidatePath("/nemocnice");
}

// --- Lékař ---

/**
 * Atomické „vzít službu“: UPDATE … WHERE status = 'free' zamkne řádek, takže
 * z dvou současných pokusů uspěje jen jeden. Unikátní index na aktivní
 * rezervaci je druhá pojistka v databázi.
 */
export async function claimShift(shiftId: string) {
  const doctor = await requireDoctor();
  // Vzít službu smí jen schválený lékař se shodnou odborností a atestací (lib/shifts.ts).
  const [shift] = await db().select().from(shifts).where(eq(shifts.id, shiftId));
  if (!shift || claimBlocker(doctor, shift)) redirect("/sluzby?nelze=1");
  const taken = await db().transaction(async (tx) => {
    const updated = await tx
      .update(shifts)
      .set({ status: "reserved" })
      .where(
        and(
          eq(shifts.id, shiftId),
          eq(shifts.status, "free"),
          eq(shifts.specialty, doctor.specialty),
          sql`${shifts.date} >= current_date`,
        ),
      )
      .returning({ id: shifts.id });
    if (!updated.length) return false;
    await tx.insert(shiftClaims).values({ shiftId, doctorId: doctor.id, status: "active" });
    return true;
  });
  redirect(taken ? "/moje?vzato=1" : "/sluzby?obsazeno=1");
}

// --- Admin ---

export async function approveDoctor(doctorId: string) {
  await assertDemoDoctor(await requireAdmin(), doctorId);
  await db().update(doctors).set({ approved: true }).where(eq(doctors.id, doctorId));
  revalidatePath("/admin");
}

/** Potvrzení rezervace: rezervovaná → potvrzená, stranám se odkryjí kontakty. Lékař musí být schválený. */
export async function confirmShift(shiftId: string) {
  await assertDemoShift(await requireAdmin(), shiftId);
  const [row] = await db()
    .select({ approved: doctors.approved })
    .from(shiftClaims)
    .innerJoin(doctors, eq(doctors.id, shiftClaims.doctorId))
    .where(and(eq(shiftClaims.shiftId, shiftId), eq(shiftClaims.status, "active")));
  if (!row?.approved) throw new Error("Lékař ještě není schválený");
  await db()
    .update(shifts)
    .set({ status: "confirmed" })
    .where(and(eq(shifts.id, shiftId), eq(shifts.status, "reserved")));
  revalidatePath("/admin");
}

/**
 * Zrušení rezervace: aktivní rezervace se zruší a služba se vrátí mezi volné.
 * Veřejný demo účet (admin) smí uvolňovat jen služby ukázkových nemocnic ze seedu.
 */
export async function releaseShift(shiftId: string) {
  const admin = await requireAdmin();
  await db().transaction(async (tx) => {
    const [row] = await tx
      .select({ hospitalUserId: hospitals.userId })
      .from(shifts)
      .innerJoin(hospitals, eq(hospitals.id, shifts.hospitalId))
      .where(eq(shifts.id, shiftId));
    if (!row) return;
    if (admin.email === DEMO_EMAIL && !row.hospitalUserId.startsWith("seed-")) {
      throw new Error("Demo účet nemůže měnit skutečné služby");
    }
    const released = await tx
      .update(shifts)
      .set({ status: "free" })
      .where(and(eq(shifts.id, shiftId), inArray(shifts.status, ["reserved", "confirmed"])))
      .returning({ id: shifts.id });
    if (released.length) {
      await tx
        .update(shiftClaims)
        .set({ status: "cancelled" })
        .where(and(eq(shiftClaims.shiftId, shiftId), eq(shiftClaims.status, "active")));
    }
  });
  revalidatePath("/admin");
}

/** Po termínu: odslouženo / neproběhlo. */
export async function closeShift(shiftId: string, status: "done" | "missed") {
  await assertDemoShift(await requireAdmin(), shiftId);
  await db()
    .update(shifts)
    .set({ status })
    .where(and(eq(shifts.id, shiftId), eq(shifts.status, "confirmed")));
  revalidatePath("/admin");
}

/**
 * Úprava odměny lékaře u služby (cena pro nemocnici zůstává). Veřejný demo účet smí měnit
 * jen služby fiktivních nemocnic ze seedu (user_id 'seed-…'), ne skutečná data.
 */
export async function setDoctorRate(shiftId: string, form: FormData) {
  const user = await requireAdmin();
  const doctorRate = Number(form.get("doctorRate"));
  if (!Number.isFinite(doctorRate) || doctorRate < 0) throw new Error("Neplatná odměna");
  const demoOnly = user.email === DEMO_EMAIL
    ? sql`${shifts.hospitalId} IN (SELECT ${hospitals.id} FROM ${hospitals} WHERE ${hospitals.userId} LIKE 'seed-%')`
    : undefined;
  await db()
    .update(shifts)
    .set({ doctorRate: Math.round(doctorRate) })
    .where(and(eq(shifts.id, shiftId), demoOnly));
  revalidatePath("/admin");
}

/**
 * „Přegenerovat demo data“: smaže ukázková data (seed + vše, co nadělaly demo účty) a nahraje
 * výchozí sadu znovu včetně demo účtů pro všechny role, s daty relativně k dnešku (resetDemoData).
 * Skutečné účty a jejich data zůstanou. Smí jen provozovatel (i veřejný demo provozovatel).
 */
export async function regenerateDemoData() {
  await requireAdmin();
  await resetDemoData();
  revalidatePath("/", "layout");
}
