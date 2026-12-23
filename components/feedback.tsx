"use client";

import { useEffect, useRef, useState } from "react";
import { KIND_LABELS, QUESTIONS } from "@/lib/feedback";

// --- Poslední chyba z konzole (přiloží se ke zpětné vazbě) ---

let lastError = "";
if (typeof window !== "undefined") {
  const remember = (value: unknown) => {
    lastError = (value instanceof Error ? `${value.name}: ${value.message}` : String(value)).slice(0, 1000);
  };
  window.addEventListener("error", (e) => remember(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => remember(e.reason));
  const original = console.error;
  console.error = (...args: unknown[]) => {
    remember(args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(" "));
    original(...args);
  };
}

const SEND_ERROR = "Odeslání se nepovedlo, zkuste to znovu.";

/** Odeslání na server; kontext (stránka, prohlížeč, okno, chyba) se přidá sám. Účet a role doplní server. */
async function send(data: { kind: string; message: string; context?: string; rating?: 1 | -1 | null; author?: string }): Promise<string | null> {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      page: location.pathname + location.search,
      userAgent: navigator.userAgent,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      lastError,
    }),
  });
  return res.ok ? null : ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? SEND_ERROR;
}

// --- Textové pole s diktováním (Web Speech API, kde ho prohlížeč má) ---

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

function DictationField({
  value,
  onChange,
  placeholder,
  rows = 3,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows?: number;
  autoFocus?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const base = useRef("");

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- podpora se dá zjistit až v prohlížeči
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  function toggle() {
    if (listening) return recognition.current?.stop();
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "cs-CZ";
    r.continuous = true;
    r.interimResults = true;
    base.current = value ? `${value} ` : "";
    r.onresult = (e) => {
      const spoken = Array.from(e.results, (result) => result[0].transcript).join("");
      onChange(base.current + spoken);
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    r.start();
    setListening(true);
  }

  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        autoFocus={autoFocus}
        className="input pr-10"
      />
      {supported && (
        <button
          type="button"
          onClick={toggle}
          title={listening ? "Zastavit diktování" : "Diktovat"}
          aria-label={listening ? "Zastavit diktování" : "Diktovat"}
          className={`absolute top-2 right-2 rounded-full p-1 text-lg leading-none ${listening ? "animate-pulse bg-rose-100" : "hover:bg-slate-100"}`}
        >
          🎤
        </button>
      )}
    </div>
  );
}

// --- Tlačítko „Zpětná vazba“ na každé stránce ---

const PANEL_KINDS = ["bug", "idea", "impression"] as const;

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof PANEL_KINDS)[number]>("bug");
  const [message, setMessage] = useState("");
  const [author, setAuthor] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setState("sending");
    const failed = await send({ kind, message, author });
    setError(failed ?? "");
    setState(failed ? "error" : "sent");
    if (!failed) setMessage("");
  }

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <form onSubmit={submit} className="card flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 shadow-lg">
          <div className="flex items-center justify-between">
            <b>Zpětná vazba</b>
            <button type="button" onClick={() => setOpen(false)} aria-label="Zavřít" className="text-slate-500">
              ✕
            </button>
          </div>
          {state === "sent" ? (
            <p className="text-sm text-emerald-700">Díky, zpětná vazba je odeslaná.</p>
          ) : (
            <>
              <div className="flex gap-1">
                {PANEL_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={kind === k ? "btn-primary flex-1" : "btn flex-1"}
                  >
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </div>
              <DictationField
                value={message}
                onChange={setMessage}
                autoFocus
                placeholder={kind === "bug" ? "Co nefunguje?" : kind === "idea" ? "Co vám chybí?" : "Jak na vás appka působí?"}
              />
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Kdo jste? (nepovinné)"
                className="input text-sm"
              />
              {state === "error" && <p className="text-sm text-rose-700">{error}</p>}
              <button disabled={state === "sending" || !message.trim()} className="btn-primary">
                Odeslat
              </button>
              <p className="text-xs text-slate-500">Přiloží se adresa stránky, účet a prohlížeč, ne obsah, který jste do appky zadali.</p>
            </>
          )}
        </form>
      )}
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          if (state === "sent") setState("idle");
        }}
        className="rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-teal-800"
      >
        Zpětná vazba
      </button>
    </div>
  );
}

// --- Jedna otázka ve správnou chvíli (nejvýš jednou za návštěvu, jde zavřít) ---

export function FeedbackQuestion({ context }: { context: keyof typeof QUESTIONS }) {
  const storageKey = `feedback-question:${context}`;
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, "1");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage je jen v prohlížeči
    setVisible(true);
  }, [storageKey]);

  if (!visible) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!(await send({ kind: "question", context, rating, message }))) setSent(true);
  }

  return (
    <form onSubmit={submit} className="card mb-4 flex flex-col gap-2 border-teal-200 bg-teal-50">
      <div className="flex items-start justify-between gap-2">
        <b className="text-sm">{QUESTIONS[context]}</b>
        <button type="button" onClick={() => setVisible(false)} aria-label="Zavřít" className="text-slate-500">
          ✕
        </button>
      </div>
      {sent ? (
        <p className="text-sm text-emerald-700">Díky!</p>
      ) : (
        <>
          <div className="flex gap-2">
            <button type="button" onClick={() => setRating(1)} className={rating === 1 ? "btn-primary" : "btn"} aria-label="Palec nahoru">
              👍
            </button>
            <button type="button" onClick={() => setRating(-1)} className={rating === -1 ? "btn-primary" : "btn"} aria-label="Palec dolů">
              👎
            </button>
          </div>
          <DictationField value={message} onChange={setMessage} rows={2} placeholder="Jedna věta (nepovinné)" />
          <button disabled={rating === null && !message.trim()} className="btn-primary self-start">
            Odeslat
          </button>
        </>
      )}
    </form>
  );
}

// --- Prázdný výpis volných služeb: místo „nic“ poptávka ---

export function DemandForm({ filter }: { filter: string }) {
  const [message, setMessage] = useState(filter);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    if (!(await send({ kind: "demand", context: "empty_search", message }))) setSent(true);
  }

  if (sent) {
    return (
      <p className="card text-sm text-emerald-700">Díky, poptávku jsme uložili.</p>
    );
  }
  return (
    <form onSubmit={submit} className="card flex flex-col gap-2">
      <p className="text-slate-500">Žádná volná služba neodpovídá filtru.</p>
      <label className="label">
        {QUESTIONS.empty_search}
        <DictationField value={message} onChange={setMessage} rows={2} placeholder="Např. interna, Plzeňský kraj, víkend, od 600 Kč/h" />
      </label>
      <button disabled={!message.trim()} className="btn-primary self-start">
        Uložit poptávku
      </button>
    </form>
  );
}
