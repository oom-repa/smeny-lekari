/**
 * Demo účty pro zájemce, jeden pro každou roli. Přihlašovací jméno = role + jméno
 * (`lekar.pepa`, `nemocnice.velka`, `provozovatel`), heslo `demo` (na přihlašovací stránce
 * tlačítka „Vyzkoušet jako …“). Skryté aliasy: `demo` (provozovatel) a starší `demo1`–`demo3`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth/[...path]) přeloží jméno
 * na skrytý technický e-mail demo účtu a heslo z env `DEMO_PASSWORD` (v kódu není).
 * Účty zakládá sám build a pojistka při prvním přihlášení (lib/demo-users.ts).
 */
export const DEMO_PASSWORD_INPUT = "demo";
export const DEMO_ALIAS = "demo"; // zpětná kompatibilita: provozovatel
export const DEMO_DOCTOR_EMAIL = "demo-lekar@smeny-lekari-demo.cz";
export const DEMO_HOSPITAL_EMAIL = "demo-nemocnice@smeny-lekari-demo.cz";
export const DEMO_EMAIL = "demo@smeny-lekari-demo.cz"; // provozovatel (admin)

export type DemoRole = "hospital" | "doctor" | "admin";

/**
 * login: přihlašovací jméno (malá písmena bez diakritiky, role.jméno); aliases: skrytá starší jména;
 * title: text tlačítka „Vyzkoušet jako …“; label: popis role; name: zobrazované jméno v appce
 * (lékař v doctors.name, nemocnice v hospitals.name, u všech i jméno v Neon Auth).
 */
export type DemoAccount = {
  login: string;
  aliases: string[];
  email: string;
  role: DemoRole;
  title: string;
  label: string;
  name: string;
};

// Pořadí: hlavní uživatel (lékař), nemocnice, provozovatel naposled.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    login: "lekar.pepa",
    aliases: ["demo1"],
    email: DEMO_DOCTOR_EMAIL,
    role: "doctor",
    title: "Lékař Pepa",
    label: "lékař (předem schválený)",
    name: "MUDr. Pepa Dvořák",
  },
  {
    login: "nemocnice.velka",
    aliases: ["demo2"],
    email: DEMO_HOSPITAL_EMAIL,
    role: "hospital",
    title: "Nemocnice Velká",
    label: "nemocnice",
    name: "Nemocnice Velká",
  },
  {
    login: "provozovatel",
    aliases: [DEMO_ALIAS, "demo3"],
    email: DEMO_EMAIL,
    role: "admin",
    title: "Provozovatel",
    label: "provozovatel (admin)",
    name: "Provozovatel",
  },
];

export const DEMO_EMAILS = DEMO_ACCOUNTS.map((a) => a.email);

/** Demo účet podle e-mailu (bez ohledu na velikost písmen), jinak undefined. */
export function demoAccount(email: string | null | undefined) {
  const address = (email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === address);
}

/** Demo účet podle přihlašovacího jména (např. `lekar.pepa`) nebo skrytého aliasu (`demo`, `demo1`–`demo3`), jinak undefined. */
export function demoAccountByLogin(login: string) {
  const name = login.trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.login === name || a.aliases.includes(name));
}

/** Přihlašovací jméno demo účtu (nebo alias) + heslo `demo` → e-mail a skutečné heslo demo účtu (když je k dispozici), jinak beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  const account = demoAccountByLogin(email);
  if (demoPassword && account && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: demoPassword };
  }
  return { email, password };
}
