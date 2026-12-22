import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { currentAccount } from "@/lib/access";
import { db } from "@/lib/db";
import { feedback } from "@/lib/schema";
import {
  APP_LABEL,
  DEFAULT_FEEDBACK_REPO,
  REF_COOKIE,
  isEmpty,
  issueBody,
  issueTitle,
  parseClientInput,
  type FeedbackInput,
} from "@/lib/feedback";
import { GITHUB_TIMEOUT_MS, takeFeedbackSlot } from "@/lib/feedback-limit";

/**
 * Uloží zpětnou vazbu do DB appky a (s env FEEDBACK_GITHUB_TOKEN) založí issue v soukromém
 * repu se zpětnou vazbou se štítkem appky. Token zůstává na serveru.
 * Účet, role, verze a odkaz ?od= se doplňují tady, klientovi se nevěří.
 */
export async function submitFeedback(raw: Record<string, unknown>) {
  const input = parseClientInput(raw);
  if (isEmpty(input)) return { ok: false as const };

  const account = await currentAccount();
  const limited = await takeFeedbackSlot(db(), await headers(), account?.user.id);
  if (limited) return { ok: false as const, limited };

  const ref = (await cookies()).get(REF_COOKIE)?.value ?? "";
  const full: FeedbackInput = {
    ...input,
    ref: decodeURIComponent(ref).slice(0, 80),
    userEmail: account?.user.email ?? "",
    role: account?.profile?.role ?? "",
    version: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || "dev",
  };

  const [row] = await db()
    .insert(feedback)
    .values({ ...full, userId: account?.user.id ?? null })
    .returning({ id: feedback.id });

  const issueUrl = await createIssue(full).catch((error) => {
    console.error("feedback: issue se nepodařilo založit", error);
    return null;
  });
  if (issueUrl) await db().update(feedback).set({ issueUrl }).where(eq(feedback.id, row.id));
  return { ok: true as const };
}

async function createIssue(f: FeedbackInput) {
  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token) return null;
  const repo = process.env.FEEDBACK_GITHUB_REPO || DEFAULT_FEEDBACK_REPO;
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title: issueTitle(f), body: issueBody(f), labels: [APP_LABEL] }),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { html_url?: string };
  return data.html_url ?? null;
}
