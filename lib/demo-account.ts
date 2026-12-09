/**
 * Demo účty pro zájemce, jeden pro každou roli: na přihlašovací stránce tlačítka
 * „Vyzkoušet jako nemocnice / lékař / provozovatel“, ručně jméno `demo-nemocnice`,
 * `demo-lekar` nebo `demo` a heslo `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth/[...path])
 * přeloží jméno na e-mail demo účtu. Heslo všech demo účtů je jen v env `DEMO_PASSWORD`, ne v kódu.
 */
export const DEMO_LOGIN = "demo";
export const DEMO_EMAIL = "demo@smeny-lekari-demo.cz"; // provozovatel (admin)
export const DEMO_HOSPITAL_EMAIL = "demo-nemocnice@smeny-lekari-demo.cz";
export const DEMO_DOCTOR_EMAIL = "demo-lekar@smeny-lekari-demo.cz";

export type DemoRole = "hospital" | "doctor" | "admin";

export const DEMO_ACCOUNTS: { login: string; email: string; role: DemoRole; label: string; name: string }[] = [
  { login: "demo-nemocnice", email: DEMO_HOSPITAL_EMAIL, role: "hospital", label: "nemocnice", name: "Demo nemocnice" },
  { login: "demo-lekar", email: DEMO_DOCTOR_EMAIL, role: "doctor", label: "lékař", name: "MUDr. Demo Lékař" },
  { login: DEMO_LOGIN, email: DEMO_EMAIL, role: "admin", label: "provozovatel", name: "Demo provozovatel" },
];

export const DEMO_EMAILS = DEMO_ACCOUNTS.map((a) => a.email);

/** Demo účet podle e-mailu (bez ohledu na velikost písmen), jinak undefined. */
export function demoAccount(email: string | null | undefined) {
  const address = (email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === address);
}

/** `demo-nemocnice` / `demo-lekar` / `demo` + heslo `demo` → demo účet (když je heslo k dispozici), jinak beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  const login = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find((a) => a.login === login);
  if (demoPassword && account && password === DEMO_LOGIN) {
    return { email: account.email, password: demoPassword };
  }
  return { email, password };
}
