import { submitFeedback } from "@/lib/feedback-server";

// Veřejné (i pro nepřihlášené), viz proxy.ts.
export async function POST(request: Request) {
  const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await submitFeedback(raw);
  if ("limited" in result) return Response.json({ ok: false, error: result.limited }, { status: 429 });
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
