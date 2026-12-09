/**
 * Demo účty pro zájemce, jeden pro každou roli. Přihlašovací jméno `demo1`–`demo3`, heslo `demo`
 * (na přihlašovací stránce tlačítka „Vyzkoušet jako …“). Starší `demo` / `demo` dál funguje
 * jako alias provozovatele.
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

export type DemoAccount = { login: string; email: string; role: DemoRole; label: string; name: string };

// Pořadí: hlavní uživatel (lékař), nemocnice, provozovatel naposled.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { login: "demo1", email: DEMO_DOCTOR_EMAIL, role: "doctor", label: "lékař", name: "MUDr. Demo Lékař" },
  { login: "demo2", email: DEMO_HOSPITAL_EMAIL, role: "hospital", label: "nemocnice", name: "Demo nemocnice" },
  { login: "demo3", email: DEMO_EMAIL, role: "admin", label: "provozovatel", name: "Demo provozovatel" },
];

export const DEMO_EMAILS = DEMO_ACCOUNTS.map((a) => a.email);

/** Demo účet podle e-mailu (bez ohledu na velikost písmen), jinak undefined. */
export function demoAccount(email: string | null | undefined) {
  const address = (email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === address);
}

/** Demo účet podle přihlašovacího jména `demo1`–`demo3` nebo aliasu `demo`, jinak undefined. */
export function demoAccountByLogin(login: string) {
  const name = login.trim().toLowerCase();
  if (name === DEMO_ALIAS) return DEMO_ACCOUNTS.find((a) => a.role === "admin");
  return DEMO_ACCOUNTS.find((a) => a.login === name);
}

/** `demoN` (nebo `demo`) + heslo `demo` → e-mail a skutečné heslo demo účtu (když je k dispozici), jinak beze změny. */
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
