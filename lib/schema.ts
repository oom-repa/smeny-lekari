import { boolean, date, integer, pgTable, smallint, text, time, timestamp, uuid } from "drizzle-orm/pg-core";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  role: text("role").$type<"admin" | "hospital" | "doctor">().notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const hospitals = pgTable("hospitals", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  department: text("department").notNull(),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  city: text("city").notNull(),
  region: text("region").notNull(),
});

export const doctors = pgTable("doctors", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  specialty: text("specialty").notNull(),
  attested: boolean("attested").notNull(),
  attestedYear: integer("attested_year"),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  city: text("city").notNull(),
  note: text("note").notNull(),
  termsAccepted: boolean("terms_accepted").notNull(),
  approved: boolean("approved").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shifts = pgTable("shifts", {
  id: uuid("id").primaryKey().defaultRandom(),
  hospitalId: uuid("hospital_id").notNull(),
  specialty: text("specialty").notNull(),
  attestationReq: text("attestation_req").$type<"attested" | "supervised" | "both">().notNull(),
  position: integer("position").notNull(),
  date: date("date").notNull(),
  timeFrom: time("time_from").notNull(),
  timeTo: time("time_to").notNull(),
  rateType: text("rate_type").$type<"hour" | "fixed">().notNull(),
  /** Cena pro nemocnici (Kč/h nebo fix podle rateType). */
  rate: integer("rate").notNull(),
  /** Odměna lékaře ve stejném typu sazby; lékař vidí jen tu. */
  doctorRate: integer("doctor_rate").notNull(),
  note: text("note").notNull(),
  status: text("status").$type<ShiftStatus>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shiftClaims = pgTable("shift_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  shiftId: uuid("shift_id").notNull(),
  doctorId: uuid("doctor_id").notNull(),
  claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").$type<"active" | "cancelled">().notNull(),
});

export type ShiftStatus = "free" | "reserved" | "confirmed" | "done" | "missed" | "cancelled";
export type Shift = typeof shifts.$inferSelect;
/** Služba tak, jak ji vidí nemocnice nebo lékař: jediná sazba `rate`, bez druhé částky. */
export type ShiftView = Omit<Shift, "doctorRate">;
export type Hospital = typeof hospitals.$inferSelect;
export type Doctor = typeof doctors.$inferSelect;

/** Uživatel už dostal ukázková data (lib/demo-data.ts). */
export const demoSeeded = pgTable("demo_seeded", {
  userId: text("user_id").primaryKey(),
  seededAt: timestamp("seeded_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Zpětná vazba z appky (migrations/003_feedback.sql). */
export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").$type<FeedbackKind>().notNull(),
  context: text("context").notNull(),
  rating: smallint("rating"),
  message: text("message").notNull(),
  author: text("author").notNull(),
  ref: text("ref").notNull(),
  userId: text("user_id"),
  userEmail: text("user_email").notNull(),
  role: text("role").notNull(),
  page: text("page").notNull(),
  version: text("version").notNull(),
  userAgent: text("user_agent").notNull(),
  viewport: text("viewport").notNull(),
  lastError: text("last_error").notNull(),
  issueUrl: text("issue_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FeedbackKind = "bug" | "idea" | "impression" | "question" | "demand";
export type Feedback = typeof feedback.$inferSelect;
