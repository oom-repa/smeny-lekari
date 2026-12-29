# Služby lékařů (smeny-lekari)

**Běží na:** https://smeny-lekari.vercel.app

Marketplace lékařských služeb (PoC): nemocnice vypíše službu, lékař si ji jedním klikem vezme, provozovatel (admin) potvrdí a na konci měsíce vidí podklady k fakturaci a výplatám. Smlouvy a peníze běží mimo systém.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

Vyzkoušení bez registrace: na přihlašovací stránce tlačítka „Vyzkoušet jako …“, ručně jméno a heslo `demo`:

| Jméno | Role | V appce |
|---|---|---|
| `lekar.pepa` | lékař (předem schválený) | MUDr. Pepa Dvořák, interna, 3 ukázkové služby |
| `nemocnice.velka` | nemocnice | Nemocnice Velká (Interní oddělení, Lesná), 3 volné služby |
| `provozovatel` | provozovatel (admin) | Provozovatel, vidí jen ukázková data |

Skryté aliasy (na stránce se neukazují): `demo` a `demo3` = provozovatel, `demo1` = lékař, `demo2` = nemocnice. Server jméno přeloží na skrytý technický e-mail demo účtu (`…@smeny-lekari-demo.cz`, uživatel ho nevidí) a heslo z env `DEMO_PASSWORD` (`lib/demo-account.ts`). Role a zobrazovaná jména demo účtů jsou dané v kódu (`DEMO_ACCOUNTS`); technické e-maily se nezměnily, takže existující účty zůstanou a dřívější výchozí jména se při buildu / přihlášení přepíšou na nová.

Demo účty i ukázková data vznikají samy, nic se nespouští ručně:
- **Build** (`vercel-build`: migrace → `scripts/demo-setup.mjs` → `next build`, jen produkce): nahraje `seed.sql`, pokud v databázi ještě není, a založí demo účty přímo ve schématu `neon_auth` (Neon Auth / Managed Better Auth drží uživatele v téže databázi): `neon_auth."user"` s `"emailVerified" = true` (přihlášení projde i se zapnutým ověřováním e-mailů) a `neon_auth.account` (`providerId = 'credential'`) s hashem hesla ve formátu Better Auth (scrypt, `lib/demo-users.ts`; test ho ověřuje knihovnou Better Auth). K tomu profil s rolí. Idempotentní: existující účty se nezdvojí, heslo se srovná s aktuálním `DEMO_PASSWORD`. Přímý zápis nepotřebuje trusted domains ani webhook registrací.
- **Pojistka při přihlášení**: když přihlášení demo účtu selže (účet chybí nebo má jiné heslo), server ho stejnou funkcí založí / opraví a přihlásí znovu (`app/api/auth/[...path]`).

Demo přístup je veřejný, proto demo provozovatel vidí a mění jen ukázková data: fiktivní nemocnice a lékaře ze `seed.sql` a záznamy demo účtů (`lib/demo-guard.ts`). Jednou denně (Vercel cron ve `vercel.json` → `/api/demo-reset`, chráněno env `CRON_SECRET`) se ukázková data obnoví: smaže se, co nadělaly demo účty, `seed.sql` se nahraje znovu do výchozího stavu a demo účty dostanou profil a ukázková data znovu (`resetDemoData` v `lib/demo-data.ts`). Skutečné účty a jejich data zůstanou; rezervace fiktivních služeb ze seedu se zruší.

**Přegenerovat demo data:** provozovatel (i demo `provozovatel`) má na `/admin` a na stránce „O tomto demu“ (`/o-demu`) tlačítko „Přegenerovat demo data“. Po potvrzení udělá totéž co denní obnova, kdykoli a opakovaně: smaže ukázková data a zbytky z ukázek a testování, nahraje výchozí sadu ze `seed.sql` a demo účtům pro všechny role (s env `DEMO_PASSWORD` je i založí, kdyby chyběly) vrátí profil a ukázková data. Všechny termíny jsou relativní k dnešku (`current_date ± n` v seedu, `inDays` v `lib/demo-data.ts`), takže ukázka nevypadá zastarale. Výchozí sada neobsahuje testovací zbytky („test“, „E2E“, „demo“ v datech), hlídá to `tests/seed.test.ts`. Automatické testy (`npm test`) jsou čisté funkce bez databáze, do demo dat nic nezapisují.

Každý uživatel dostane po přihlášení jednou ukázková data (`lib/demo-data.ts`, značka v tabulce `demo_seeded`): bez profilu roli lékaře (čeká na schválení) a 3 služby ve fiktivních nemocnicích ze seedu, lékař bez služeb tytéž služby, nemocnice bez služeb 3 volné služby.

## Demo

Totéž je v appce na stránce **„O tomto demu“** (`/o-demu`, odkaz v hlavičce, na úvodní a přihlašovací stránce, přístupná i bez přihlášení).

Služby lékařů propojují nemocnice, které nemají kým obsadit služby, s lékaři, kteří chtějí sloužit jen občas. Nemocnice službu vypíše, lékař si ji jedním klikem vezme a provozovatel rezervaci potvrdí. Na konci měsíce má provozovatel podklady k fakturaci a výplatám. Všechna data v demu jsou vymyšlená: nemocnice, lékaři, kontakty i služby.

**Role:** nemocnice (vypisuje služby a sleduje jejich stav; demo „Nemocnice Velká“), lékař (hledá a bere služby, vidí své služby a výdělek; demo „Lékař Pepa“, už schválený), provozovatel (schvaluje lékaře, potvrzuje rezervace, uzavírá služby po termínu, měsíční přehled; demo „Provozovatel“).

**Co opravdu funguje**
- Přihlášení do tří rolí bez registrace (tlačítka „Vyzkoušet jako …“ na přihlašovací stránce).
- Nemocnice vypíše službu: odbornost, atestace, 1. nebo 2. lékař, datum, čas i přes půlnoc (např. 18:00–06:00), hodinová nebo pevná sazba, poznámka. Vidí stav svých služeb.
- Lékař hledá volné služby s filtrem (odbornost, kraj, datum, minimální sazba) a jedním klikem si službu vezme. Vzetí je atomické: tutéž službu si nemohou vzít dva lékaři naráz.
- Appka hlídá, kdo smí službu vzít: jen schválený lékař se shodnou odborností a požadovanou atestací, jinak ukáže důvod.
- Provozovatel schvaluje lékaře, potvrzuje rezervace nebo je vrací mezi volné, po termínu označí odslouženo nebo neproběhlo a může upravit odměnu lékaře.
- Kontakty se oběma stranám ukážou až po potvrzení provozovatelem.
- Lékař vidí své služby a orientační výdělek.
- Měsíční přehled: podklady k fakturaci podle nemocnic a k výplatám podle lékařů, upozornění nad 300 hodin za rok, export do CSV.
- Zpětná vazba tlačítkem vpravo dole (chyba, nápad, dojem) odkudkoli, i bez přihlášení.

**Co je simulované nebo zatím chybí**
- Ověření lékaře (diplom, atestace, praxe) probíhá ručně mimo appku, v appce je jen tlačítko „Schválit“.
- Smlouvy, výplaty lékařům a fakturace nemocnicím běží mimo appku; appka dává jen podklady a export.
- Appka nikomu neposílá e-maily ani SMS: o nové službě nebo potvrzení se strany dozví, až appku otevřou.
- Nejsou kalendáře, automatické párování lékařů se službami, chat ani hodnocení.
- Registrace je otevřená jen pro pozvané e-maily; na ukázku stačí demo účty.
- Demo provozovatel vidí a mění jen ukázková data, ne skutečné účty.
- Ukázková data se každou noc sama vrátí do výchozího stavu; provozovatel to může udělat kdykoli tlačítkem „Přegenerovat demo data“.

**Ukázka za pět minut**
1. Na přihlašovací stránce klikněte na „Vyzkoušet jako Nemocnice Velká“ a v „Vypsat službu“ vypište noční službu Interna 18:00–06:00. Objeví se v „Moje služby“ jako volná.
2. Odhlaste se a přihlaste jako „Lékař Pepa“. Ve „Volné služby“ vyfiltrujte Interna a u nové služby klikněte „Vzít službu“. Služba je rezervovaná, kontakt na nemocnici zatím skrytý.
3. Odhlaste se a přihlaste jako „Provozovatel“. V „Ke schválení“ potvrďte Pepovu rezervaci; můžete i schválit čekajícího lékaře.
4. Znovu jako Lékař Pepa: v „Moje služby“ je u potvrzené služby kontakt na nemocnici. Nemocnice naopak vidí lékaře.
5. Jako Provozovatel otevřete „Měsíční přehled“: fakturace podle nemocnic, výplaty podle lékařů a export CSV. Na konci můžete demo vrátit tlačítkem „Přegenerovat demo data“.

Text stránky je v `app/o-demu/page.tsx`; při změně funkcí upravit oba texty.

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Nemocnice, hlavně mimo velká města, těžko obsazují služby a systém drží kmenoví lékaři, kteří přesluhují. Od externistů chtějí úvazek a pravidelné služby. Spousta lékařů by přitom sloužila občas, třeba jednou za dva měsíce, a tahle nabídka nemá kde potkat poptávku. Dnes se to řeší známostmi, telefonáty primářů a personálními agenturami s vysokou marží.

### Pro koho
Poptávka: nemocnice. Nabídka: mladí lékaři bez kmenové nemocnice a atestovaní lékaři s vlastní ambulancí. Provozovatel je třetí role.

### Co má appka dělat
- Nemocnice: profil a vypisování služeb (odbornost, požadavek atestace, pozice 1. nebo 2. lékař, datum, čas od–do i přes půlnoc, sazba za hodinu nebo fixně, poznámka). Vidí své služby a stav.
- Lékař: profil (odbornost, atestace a rok, telefon, město), volné služby s filtrem (odbornost, kraj, datum, minimální sazba), „Vzít službu“ jedním klikem, přehled svých služeb a orientační výdělek.
- Provozovatel: schvaluje lékaře (ověření ručně mimo systém), potvrzuje rezervace, po termínu označí odslouženo nebo neproběhlo.
- Kontakty se oběma stranám odkryjí až po potvrzení provozovatelem. Provozovatel je vrátný i místo, kde vzniká marže.
- Měsíční přehled: podklady k fakturaci podle nemocnic a k výplatám podle lékařů, varování nad 300 hodin za rok, export CSV.
- Služba má nejvýš jednu aktivní rezervaci; vzetí služby je atomické.

### Co záměrně není v rozsahu
- Platby, generování smluv, kalendáře, automatické párování, chat, e-maily a SMS, hodnocení.

### Hotovo, když
1. Nemocnice vypíše noční službu 18–06, lékař ji z mobilu najde a vezme do minuty.
2. Provozovatel schválí lékaře, potvrdí rezervaci a stranám se ukážou kontakty.
3. Měsíční přehled ukáže fakturaci podle nemocnic a výplaty podle lékařů včetně exportu.
4. Dvě současné rezervace téže služby nejsou možné.

### Kde je potenciál a co má prototyp ověřit
- Zamýšlený model: provozovatel lékaře zaměstnává na dohodu, s nemocnicí má rámcovou smlouvu, nemocnici fakturuje a bere marži (rozdíl mezi cenou pro nemocnici a odměnou lékaře).
- Druhá zvažovaná podoba je software pro nemocnici nebo síť klinik na správu vlastní „banky zástupů“: právně čistší, nemocnice si dohody řeší sama.
- V zahraničí zavedená kategorie, v Česku žádný digitální hráč.
- Ověřit: vypisují nemocnice služby a berou je lékaři? Vychází marže? Začít úzce, jedním regionem nebo odborností, klidně s ručním obsazováním prvních služeb.
- Rozšíření na sestry by objem znásobilo.

### Rizika a hranice
- Právní režim určuje celý model: zprostředkování zaměstnání za úplatu vyžaduje povolení agentury práce. Je třeba rozlišovat nemocniční služby a ambulantní pohotovost, která má jiný režim.
- Limity dohod a přesčasů; ověřování kvalifikace; kdo ručí za neodslouženou službu.
- Dvoustranný studený start a provozní práce (ověřování lékařů, výpadky).
- Smlouvy, výplaty a fakturace běží mimo appku. Pokud z toho bude produkt pro nemocnice, kód má být v soukromém repu.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

## Role a stránky

- **Nemocnice** (`/nemocnice`, `/nemocnice/nova`): profil, vypisování služeb (i přes půlnoc, např. 18:00–06:00), stav služeb, lékař se zobrazí až po potvrzení.
- **Lékař** (`/sluzby`, `/moje`): volné služby s filtrem (odbornost, kraj, datum, min. Kč/h), „Vzít službu“ (jen schválený lékař se shodnou odborností a atestací; jinak místo tlačítka důvod, např. „čeká na schválení“), moje služby s orientačním výdělkem. Kontakt na nemocnici až po schválení účtu a potvrzení rezervace.
- **Admin** (`/admin`, `/admin/prehled`): schvalování lékařů, potvrzení rezervací nebo „vrátit mezi volné“ (zruší rezervaci), odslouženo / neproběhlo, úprava odměny lékaře u služby, měsíční přehled per nemocnice a per lékař (fakturace, výplaty, marže; varování nad 300 h/rok a nad měsíčním limitem DPP), export CSV.

**Dvě částky u služby:** `rate` je cena pro nemocnici, `doctor_rate` odměna lékaře (stejný typ sazby, hodinová nebo fix). Při vypsání se odměna spočítá jako cena minus marže z env `MARGIN_PERCENT`, admin ji pak může upravit. Lékař vidí jen odměnu, nemocnice jen cenu (`forDoctor` / `forHospital` v `lib/shifts.ts`, použité v `lib/queries.ts`). Měsíční limit DPP pro upozornění je v env `DPP_MONTHLY_LIMIT`. Demo účet smí upravovat odměnu jen u služeb fiktivních nemocnic ze seedu.

- **Zpětná vazba** (všude): tlačítko vpravo dole i pro nepřihlášené (Chyba / Nápad / Dojem, diktování, nepovinné „Kdo jste“); samo přiloží stránku, verzi (commit), účet a roli, prohlížeč, okno a poslední chybu z konzole. Otázka po vzetí služby (lékař) a po vypsání služby (nemocnice), nejvýš jednou za návštěvu. Prázdný výpis volných služeb nabídne poptávku „Jakou službu hledáte?“. Odkaz `?od=jmeno` se uloží do cookie a přidá ke všemu, co člověk pošle. Ukládá se do tabulky `feedback` a s env `FEEDBACK_GITHUB_TOKEN` i jako issue v soukromém repu `oom-repa/zpetna-vazba` (env `FEEDBACK_GITHUB_REPO`) se štítkem `smeny-lekari`. Admin vidí vše včetně role na `/admin/zpetna-vazba`.

Po registraci si uživatel na `/profil` zvolí roli nemocnice / lékař. Admina nastaví `npm run db:make-admin -- <email>` (uživatel se nejdřív zaregistruje).

## Struktura

- `app/actions.ts` – všechny zápisy (server actions); oprávnění podle role se kontrolují tady, čtení v `lib/queries.ts` („RLS“ ze zadání vynucená na serveru)
- `lib/shifts.ts` – čistá logika: číselníky, hodiny přes půlnoc, výdělek, filtr, měsíční součty, CSV (testy v `tests/`)
- `lib/access.ts` – profil a role přihlášeného uživatele; `lib/auth.ts` – Neon Auth
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); `seed.sql` – fiktivní data (3 nemocnice, 8 lékařů, 15 služeb), nahraje je build (`scripts/demo-setup.mjs`); opakované nahrání je vrátí do výchozího stavu
- „Vzít službu“ je atomické: `UPDATE … WHERE status = 'free'` + unikátní index na aktivní rezervaci

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole
npm install
npm run db:migrate && npm run db:demo   # seed + demo účty (s DEMO_PASSWORD)
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t smeny-lekari . && docker run -p 3000:3000 --env-file .env.local smeny-lekari` (při startu proběhnou migrace a založí se demo data a účty).

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, proměnné z `.env.example` jako *sensitive*. Denní obnovu demo dat spouští Vercel cron z `vercel.json`; potřebuje env `CRON_SECRET` (bez něj obnova neproběhne). V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro e-maily nebo domény z env `ALLOWED_EMAILS` (čárkami, např. `jan@firma.cz,@mildblue.cz`; na Vercelu typ *plain*, prázdné = nikdo se nezaregistruje, přihlášení existujících účtů funguje dál; demo účty se neregistrují, zakládá je server). Skutečnou kontrolu dělá blokující webhook Neon Auth `user.before_create` v `app/api/neon-auth-webhook/route.ts` (URL `https://<adresa appky>/api/neon-auth-webhook` se nastavuje v Neon Auth, *Settings → Better Auth → Webhooks*); kontrola v `app/api/auth` dává jen hezčí hlášku.
