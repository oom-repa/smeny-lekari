import { isEmailAllowed } from "@/lib/allowed-emails";
import { demoAccount, resolveDemoLogin } from "@/lib/demo-account";
import { ensureDemoUsers } from "@/lib/demo-users";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";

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

  const response = await auth().handler().POST(demo.signIn(), context);
  if (response.ok) return response;
  // Pojistka: demo účet chybí nebo má jiné heslo (účty jinak zakládá build) → založit / opravit a znovu přihlásit.
  const account = demoAccount(demo.email);
  const client = await pool().connect();
  try {
    if (account) await ensureDemoUsers(client, process.env.DEMO_PASSWORD ?? "", [account]);
  } catch (error) {
    console.error("Demo účet se nepodařilo založit", error);
    return response;
  } finally {
    client.release();
  }
  return auth().handler().POST(demo.signIn(), context);
}

// Přihlášení demo jménem (`lekar.pepa`, `nemocnice.velka`, `provozovatel`; skryté aliasy `demo`, `demo1`–`demo3`) s heslem `demo` přeloží na demo účet;
// jeho heslo je jen v env DEMO_PASSWORD. Pro ostatní přihlášení vrací null.
async function demoLogin(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/sign-in/email")) return null;
  const body = (await request.clone().json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return null;
  const login = resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (login.email === body.email) return null;
  const headers = new Headers(request.headers);
  headers.delete("content-length"); // tělo má jinou délku
  return {
    email: login.email,
    signIn: () =>
      new Request(url, { method: "POST", headers, body: JSON.stringify({ ...body, ...login }) }),
  };
}
