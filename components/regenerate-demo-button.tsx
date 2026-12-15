"use client";

import { useState, useTransition } from "react";
import { regenerateDemoData } from "@/app/actions";

/** Tlačítko „Přegenerovat demo data“ (jen provozovatel): po potvrzení vrátí demo do výchozího stavu. */
export function RegenerateDemoButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run() {
    if (!window.confirm("Smazat všechna demo data a nahrát výchozí ukázkovou sadu znovu? Změny z ukázek a testování zmizí.")) return;
    setMessage("");
    startTransition(async () => {
      try {
        await regenerateDemoData();
        setMessage("Hotovo, demo je ve výchozím stavu.");
      } catch {
        setMessage("Přegenerování se nepovedlo, zkuste to znovu.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={run} disabled={pending} className="btn">
        {pending ? "Přegenerovávám…" : "Přegenerovat demo data"}
      </button>
      {message && <span className="text-sm text-slate-600">{message}</span>}
    </div>
  );
}
