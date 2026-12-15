import type { Metadata } from "next";
import Link from "next/link";
import { RegenerateDemoButton } from "@/components/regenerate-demo-button";
import { currentAccount } from "@/lib/access";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_INPUT } from "@/lib/demo-account";

export const metadata: Metadata = { title: "O tomto demu · Služby lékařů" };

// Popis dema pro člověka, který ho nestavěl: co appka dělá, role, co je funkční a co simulované,
// a postup ukázky. Stejný text je v README (sekce „Demo“).

const WORKS = [
  "Přihlášení do tří rolí bez registrace (tlačítka „Vyzkoušet jako …“ na přihlašovací stránce).",
  "Nemocnice vypíše službu: odbornost, atestace, 1. nebo 2. lékař, datum, čas i přes půlnoc (např. 18:00–06:00), hodinová nebo pevná sazba, poznámka. Vidí stav svých služeb.",
  "Lékař hledá volné služby s filtrem (odbornost, kraj, datum, minimální sazba) a jedním klikem si službu vezme. Vzetí je atomické: tutéž službu si nemohou vzít dva lékaři naráz.",
  "Appka hlídá, kdo smí službu vzít: jen schválený lékař se shodnou odborností a požadovanou atestací, jinak ukáže důvod.",
  "Provozovatel schvaluje lékaře, potvrzuje rezervace nebo je vrací mezi volné, po termínu označí odslouženo nebo neproběhlo a může upravit odměnu lékaře.",
  "Kontakty se oběma stranám ukážou až po potvrzení provozovatelem.",
  "Lékař vidí své služby a orientační výdělek.",
  "Měsíční přehled: podklady k fakturaci podle nemocnic a k výplatám podle lékařů, upozornění nad 300 hodin za rok, export do CSV.",
  "Zpětná vazba tlačítkem vpravo dole (chyba, nápad, dojem) odkudkoli, i bez přihlášení.",
];

const SIMULATED = [
  "Ověření lékaře (diplom, atestace, praxe) probíhá ručně mimo appku, v appce je jen tlačítko „Schválit“.",
  "Smlouvy, výplaty lékařům a fakturace nemocnicím běží mimo appku; appka dává jen podklady a export.",
  "Appka nikomu neposílá e-maily ani SMS: o nové službě nebo potvrzení se strany dozví, až appku otevřou.",
  "Nejsou kalendáře, automatické párování lékařů se službami, chat ani hodnocení.",
  "Registrace je otevřená jen pro pozvané e-maily; na ukázku stačí demo účty.",
  "Demo provozovatel vidí a mění jen ukázková data, ne skutečné účty.",
  "Ukázková data se každou noc sama vrátí do výchozího stavu; provozovatel to může udělat kdykoli tlačítkem „Přegenerovat demo data“.",
];

const STEPS = [
  "Na přihlašovací stránce klikněte na „Vyzkoušet jako Nemocnice Velká“ a v „Vypsat službu“ vypište noční službu Interna 18:00–06:00. Objeví se v „Moje služby“ jako volná.",
  "Odhlaste se a přihlaste jako „Lékař Pepa“. Ve „Volné služby“ vyfiltrujte Interna a u nové služby klikněte „Vzít službu“. Služba je rezervovaná, kontakt na nemocnici zatím skrytý.",
  "Odhlaste se a přihlaste jako „Provozovatel“. V „Ke schválení“ potvrďte Pepovu rezervaci; můžete i schválit čekajícího lékaře.",
  "Znovu jako Lékař Pepa: v „Moje služby“ je u potvrzené služby kontakt na nemocnici. Nemocnice naopak vidí lékaře.",
  "Jako Provozovatel otevřete „Měsíční přehled“: fakturace podle nemocnic, výplaty podle lékařů a export CSV. Na konci můžete demo vrátit tlačítkem „Přegenerovat demo data“.",
];

export default async function AboutDemoPage() {
  const account = await currentAccount();
  const isAdmin = account?.profile?.role === "admin";

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h1">O tomto demu</h1>
      <p className="text-slate-700">
        Služby lékařů propojují nemocnice, které nemají kým obsadit služby, s lékaři, kteří chtějí sloužit jen občas.
        Nemocnice službu vypíše, lékař si ji jedním klikem vezme a provozovatel rezervaci potvrdí. Na konci měsíce
        má provozovatel podklady k fakturaci a výplatám.
      </p>
      <p className="mt-3 text-slate-700">
        Všechna data v demu jsou vymyšlená: nemocnice, lékaři, kontakty i služby.
      </p>

      <h2 className="h2">Role</h2>
      <ul className="flex flex-col gap-2">
        <li className="card text-sm">
          <b>Nemocnice</b> – vypisuje služby a sleduje jejich stav. Demo účet „Nemocnice Velká“.
        </li>
        <li className="card text-sm">
          <b>Lékař</b> – hledá volné služby, bere je a vidí své služby a výdělek. Demo účet „Lékař Pepa“ (už schválený).
        </li>
        <li className="card text-sm">
          <b>Provozovatel</b> – schvaluje lékaře, potvrzuje rezervace, uzavírá služby po termínu a má měsíční přehled.
          Demo účet „Provozovatel“.
        </li>
      </ul>
      <p className="mt-2 text-sm text-slate-500">
        Ručně: {DEMO_ACCOUNTS.map((a) => a.login).join(", ")}; heslo {DEMO_PASSWORD_INPUT}.
      </p>

      <h2 className="h2">Co opravdu funguje</h2>
      <ul className="list-disc space-y-1 pl-5 text-slate-700">
        {WORKS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="h2">Co je simulované nebo zatím chybí</h2>
      <ul className="list-disc space-y-1 pl-5 text-slate-700">
        {SIMULATED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="h2">Ukázka za pět minut</h2>
      <ol className="list-decimal space-y-2 pl-5 text-slate-700">
        {STEPS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>

      <h2 className="h2">Výchozí stav dema</h2>
      {isAdmin ? (
        <div className="card flex flex-col gap-2">
          <p className="text-sm text-slate-600">
            Smaže ukázková data a zbytky z ukázek a nahraje výchozí sadu znovu, včetně demo účtů pro všechny role a s
            termíny podle dnešního dne.
          </p>
          <RegenerateDemoButton />
        </div>
      ) : (
        <p className="text-slate-700">
          Po ukázce vrátí demo do výchozího stavu tlačítko „Přegenerovat demo data“, které má po přihlášení provozovatel
          (zde i v sekci „Ke schválení“).
        </p>
      )}

      <div className="mt-8">
        <Link href={account ? "/" : "/auth/sign-in"} className="btn-primary">
          {account ? "Zpět do aplikace" : "Vyzkoušet demo"}
        </Link>
      </div>
    </div>
  );
}
