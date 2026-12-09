import { resetDemoData } from "@/lib/demo-data";

/**
 * Denní obnova ukázkových dat ze seedu (vercel.json → crons). Vercel posílá
 * `Authorization: Bearer <CRON_SECRET>`; bez nastaveného CRON_SECRET je obnova vypnutá.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ message: "Neoprávněno" }, { status: 401 });
  }
  return Response.json(await resetDemoData());
}
