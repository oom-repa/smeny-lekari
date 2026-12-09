import { requireAdmin } from "@/lib/access";
import { KIND_LABELS, QUESTIONS, ROLE_LABELS } from "@/lib/feedback";
import { allFeedback } from "@/lib/queries";

/** Zpětná vazba, odpovědi na otázky a poptávky lékařů – vždy s rolí, kdo psal. */
export default async function FeedbackPage() {
  await requireAdmin();
  const rows = await allFeedback();
  const demands = rows.filter((r) => r.kind === "demand");
  const other = rows.filter((r) => r.kind !== "demand");

  return (
    <div>
      <h1 className="h1">Zpětná vazba</h1>

      <h2 className="h2">Poptávky – jakou službu lékaři hledají ({demands.length})</h2>
      <List rows={demands} empty="Zatím žádná poptávka." />

      <h2 className="h2">Hlášení a odpovědi ({other.length})</h2>
      <List rows={other} empty="Zatím nic." />
    </div>
  );
}

function List({ rows, empty }: { rows: Awaited<ReturnType<typeof allFeedback>>; empty: string }) {
  if (rows.length === 0) return <p className="text-slate-500">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((f) => (
        <li key={f.id} className="card text-sm">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{KIND_LABELS[f.kind]}</span>
            <span className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
              {f.role ? ROLE_LABELS[f.role] ?? f.role : "nepřihlášený"}
            </span>
            <span>{f.createdAt.toLocaleString("cs-CZ", { timeZone: "Europe/Prague" })}</span>
            {f.userEmail && <span>{f.userEmail}</span>}
            {f.author && <span>· {f.author}</span>}
            {f.ref && <span>· od: {f.ref}</span>}
            {f.issueUrl && (
              <a href={f.issueUrl} className="ml-auto text-teal-700 hover:underline">
                issue
              </a>
            )}
          </div>
          {f.context && QUESTIONS[f.context] && f.kind !== "demand" && (
            <div className="text-slate-500">{QUESTIONS[f.context]}</div>
          )}
          <div>
            {f.rating === 1 && "👍 "}
            {f.rating === -1 && "👎 "}
            {f.message}
          </div>
          <div className="mt-1 text-xs text-slate-400">{f.page}</div>
        </li>
      ))}
    </ul>
  );
}
