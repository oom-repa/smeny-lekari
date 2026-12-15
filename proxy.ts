import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { REF_COOKIE } from "@/lib/feedback";

// Bez přihlášení: úvodní stránka, „O tomto demu“, health, zpětná vazba, obnova demo dat (chráněná CRON_SECRET) a webhook Neon Auth, ověřený podpisem (přihlašovací stránky a /api/auth jsou veřejné samy).
export default async function proxy(request: NextRequest) {
  const response = await auth().middleware({
    loginUrl: "/auth/sign-in",
    publicRoutes: ["/", "/o-demu", "/api/health", "/api/feedback", "/api/demo-reset", "/api/neon-auth-webhook"],
  })(request);

  // Odkaz pro konkrétního člověka (?od=jmeno): zapamatuje se v cookie a přidá se ke zpětné vazbě.
  const ref = request.nextUrl.searchParams.get(REF_COOKIE)?.trim();
  if (ref && response) {
    response.cookies.set(REF_COOKIE, encodeURIComponent(ref.slice(0, 80)), {
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt)$).*)"],
};
