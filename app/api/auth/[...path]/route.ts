import { isEmailAllowed } from "@/lib/allowed-emails";
import { demoAccount, resolveDemoLogin } from "@/lib/demo-account";
import { auth } from "@/lib/auth";

type Context = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: Context) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: Context) {
  // Registrace jen pro e-maily z env ALLOWED_EMAILS; přihlášení existujících účtů beze změny.
  const { path } = await context.params;
  if (path.join("/").endsWith("sign-up/email")) {
    const body = await request.clone().json().catch(() => ({}));
    if (!isEmailAllowed(String(body.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  const demo = await demoLogin(request);
  if (!demo) return auth().handler().POST(request, context);

  const response = await auth().handler().POST(demo.signIn, context);
  if (response.ok) return response;
  // Demo účet ještě neexistuje: založí se (e-maily demo účtů smí vždy, lib/allowed-emails.ts) a rovnou přihlásí.
  const signUpPath = path.slice(0, -2).concat("sign-up", "email");
  return auth().handler().POST(demo.signUp, { params: Promise.resolve({ path: signUpPath }) });
}

// Přihlášení `demo-nemocnice` / `demo-lekar` / `demo` s heslem `demo` přeloží na demo účet;
// jeho heslo je jen v env DEMO_PASSWORD. Pro ostatní přihlášení vrací null.
async function demoLogin(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/sign-in/email")) return null;
  const body = (await request.clone().json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return null;
  const login = resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (login.email === body.email) return null;
  const post = (pathname: string, extra: Record<string, unknown> = {}) =>
    new Request(new URL(pathname, url), {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify({ ...body, ...login, ...extra }),
    });
  return {
    signIn: post(url.pathname),
    signUp: post(url.pathname.replace(/sign-in\/email$/, "sign-up/email"), { name: demoAccount(login.email)?.name ?? "Demo" }),
  };
}
