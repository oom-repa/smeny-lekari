import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { currentUser, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { doctors, hospitals, profiles } from "@/lib/schema";

// Oprávnění (v zadání „RLS“) se hlídají tady a v každém dotazu podle role:
// nemocnice vidí jen své služby, lékař volné a své, admin vše.

export async function getProfile(userId: string) {
  const [profile] = await db().select().from(profiles).where(eq(profiles.userId, userId));
  return profile ?? null;
}

/** Přihlášený uživatel s profilem; bez profilu → dokončení registrace. */
export async function currentAccount() {
  const user = await currentUser();
  if (!user) return null;
  const profile = await getProfile(user.id);
  return { user, profile };
}

export async function requireHospital() {
  const user = await requireUser();
  const [hospital] = await db().select().from(hospitals).where(eq(hospitals.userId, user.id));
  if (!hospital) redirect("/profil");
  return hospital;
}

export async function requireDoctor() {
  const user = await requireUser();
  const [doctor] = await db().select().from(doctors).where(eq(doctors.userId, user.id));
  if (!doctor) redirect("/profil");
  return doctor;
}

export async function requireAdmin() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (profile?.role !== "admin") throw new Error("Jen pro admina");
  return user;
}
