"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(form: FormData) {
    setPending(true);
    setError("");
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const { error } =
      mode === "sign-up"
        ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
        : await authClient.signIn.email({ email, password });
    if (error) {
      setError(error.message || "Nepovedlo se");
      setPending(false);
    } else {
      window.location.href = "/";
    }
  }

  return (
    <form action={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 px-4">
      <h1 className="text-2xl font-bold">{mode === "sign-up" ? "Registrace" : "Přihlášení"}</h1>
      {mode === "sign-up" && <input name="name" placeholder="Jméno" required className="input" />}
      <input name="email" type="email" placeholder="E-mail" required className="input" />
      <input name="password" type="password" placeholder="Heslo (aspoň 8 znaků)" minLength={8} required className="input" />
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {mode === "sign-up" ? "Zaregistrovat" : "Přihlásit"}
      </button>
      {mode === "sign-up" ? (
        <Link href="/auth/sign-in" className="text-sm text-slate-500">
          Už mám účet
        </Link>
      ) : (
        <Link href="/auth/sign-up" className="text-sm text-slate-500">
          Nemám účet – registrace
        </Link>
      )}
    </form>
  );
}
