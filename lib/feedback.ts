// Čistá logika zpětné vazby (bez DB a sítě, testy v tests/feedback.test.ts).

export const FEEDBACK_KINDS = ["bug", "idea", "impression", "question", "demand"] as const;
export type Kind = (typeof FEEDBACK_KINDS)[number];

export const KIND_LABELS: Record<Kind, string> = {
  bug: "Chyba",
  idea: "Nápad",
  impression: "Dojem",
  question: "Otázka po akci",
  demand: "Poptávka služby",
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "provozovatel",
  hospital: "nemocnice",
  doctor: "lékař",
};

/** Otázky ve správnou chvíli (context → text otázky). */
export const QUESTIONS: Record<string, string> = {
  after_claim: "Co vám chybělo k rozhodnutí?",
  after_create: "Co ve formuláři chybí?",
  empty_search: "Jakou službu hledáte (odbornost, kraj, sazba)?",
};

export const REF_COOKIE = "od";
export const DEFAULT_FEEDBACK_REPO = "oom-repa/zpetna-vazba";
export const APP_LABEL = "smeny-lekari";

export type FeedbackInput = {
  kind: Kind;
  context: string;
  rating: -1 | 1 | null;
  message: string;
  author: string;
  ref: string;
  userEmail: string;
  role: string;
  page: string;
  version: string;
  userAgent: string;
  viewport: string;
  lastError: string;
};

const clip = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Ze surového JSONu z prohlížeče udělá bezpečný vstup (jen to, co klient smí poslat). */
export function parseClientInput(raw: Record<string, unknown>) {
  const kind = FEEDBACK_KINDS.includes(raw.kind as Kind) ? (raw.kind as Kind) : "impression";
  const rating = raw.rating === 1 || raw.rating === -1 ? raw.rating : null;
  return {
    kind,
    context: clip(raw.context, 40),
    rating,
    message: clip(raw.message, 4000),
    author: clip(raw.author, 120),
    page: clip(raw.page, 500),
    userAgent: clip(raw.userAgent, 400),
    viewport: clip(raw.viewport, 20),
    lastError: clip(raw.lastError, 1000),
  } as const;
}

/** Je co uložit? (text, nebo aspoň palec u otázky) */
export function isEmpty(input: { message: string; rating: number | null }) {
  return !input.message && input.rating === null;
}

export function issueTitle(f: FeedbackInput) {
  const head = f.context && QUESTIONS[f.context] ? QUESTIONS[f.context] : KIND_LABELS[f.kind];
  const thumb = f.rating === 1 ? "👍 " : f.rating === -1 ? "👎 " : "";
  const text = f.message.replace(/\s+/g, " ").slice(0, 70);
  return `[${KIND_LABELS[f.kind]}] ${thumb}${text || head}`.slice(0, 120);
}

export function issueBody(f: FeedbackInput) {
  const role = f.role ? ROLE_LABELS[f.role] ?? f.role : "nepřihlášený";
  const lines = [
    f.context && QUESTIONS[f.context] ? `**Otázka:** ${QUESTIONS[f.context]}` : "",
    f.rating !== null ? `**Hodnocení:** ${f.rating === 1 ? "👍" : "👎"}` : "",
    "",
    f.message || "_(bez textu)_",
    "",
    "---",
    `- Typ: ${KIND_LABELS[f.kind]}`,
    `- Role: ${role}`,
    `- Účet: ${f.userEmail || "–"}`,
    `- Kdo jste: ${f.author || "–"}`,
    `- Odkaz od: ${f.ref || "–"}`,
    `- Stránka: ${f.page || "–"}`,
    `- Verze: ${f.version || "–"}`,
    `- Prohlížeč: ${f.userAgent || "–"}`,
    `- Okno: ${f.viewport || "–"}`,
    `- Poslední chyba v konzoli: ${f.lastError ? "`" + f.lastError.replace(/`/g, "'") + "`" : "–"}`,
  ];
  return lines.filter((l, i) => l !== "" || i > 1).join("\n");
}
