/**
 * Demo účet pro zájemce: přihlásí se jménem `demo` a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth/[...path])
 * přeloží `demo` / `demo` na demo účet. Jeho heslo je jen v env `DEMO_PASSWORD`, ne v kódu.
 */
export const DEMO_LOGIN = "demo";
export const DEMO_EMAIL = "demo@smeny-lekari-demo.cz";

/** `demo` / `demo` → demo účet (když je heslo k dispozici), jinak beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  if (demoPassword && email.trim().toLowerCase() === DEMO_LOGIN && password === DEMO_LOGIN) {
    return { email: DEMO_EMAIL, password: demoPassword };
  }
  return { email, password };
}
