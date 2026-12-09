# Služby lékařů (smeny-lekari)

Marketplace lékařských služeb (PoC): nemocnice vypíše službu, lékař si ji jedním klikem vezme, provozovatel (admin) potvrdí a na konci měsíce vidí podklady k fakturaci a výplatám. Smlouvy a peníze běží mimo systém.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

Vyzkoušení bez registrace: na přihlašovací stránce tlačítka „Vyzkoušet jako nemocnice / lékař / provozovatel“ (ručně jméno `demo-nemocnice`, `demo-lekar` nebo `demo` a heslo `demo`). Server je přeloží na demo účty `demo-nemocnice@`, `demo-lekar@` a `demo@smeny-lekari-demo.cz` a heslo bere z env `DEMO_PASSWORD` (`lib/demo-account.ts`); když účet ještě neexistuje, při prvním přihlášení ho založí. Role mají demo účty dané předem, demo lékař je předem schválený. Celý průchod: nemocnice vypíše službu, lékař ji vezme, provozovatel potvrdí.

Demo přístup je veřejný, proto demo provozovatel vidí a mění jen ukázková data: fiktivní nemocnice a lékaře ze `seed.sql` a záznamy demo účtů (`lib/demo-guard.ts`). Jednou denně (Vercel cron ve `vercel.json` → `/api/demo-reset`, chráněno env `CRON_SECRET`) se ukázková data obnoví: smaže se, co nadělaly demo účty, `seed.sql` se nahraje znovu do výchozího stavu a demo účty dostanou profil a ukázková data znovu (`resetDemoData` v `lib/demo-data.ts`). Skutečné účty a jejich data zůstanou; rezervace fiktivních služeb ze seedu se zruší.

Každý uživatel dostane po přihlášení jednou ukázková data (`lib/demo-data.ts`, značka v tabulce `demo_seeded`): bez profilu roli lékaře (čeká na schválení) a 3 služby ve fiktivních nemocnicích ze seedu, lékař bez služeb tytéž služby, nemocnice bez služeb 3 volné služby.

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
- **Lékař** (`/sluzby`, `/moje`): volné služby s filtrem (odbornost, kraj, datum, min. Kč/h), „Vzít službu“, moje služby s orientačním výdělkem. Kontakt na nemocnici až po schválení účtu a potvrzení rezervace.
- **Admin** (`/admin`, `/admin/prehled`): schvalování lékařů, potvrzení rezervací, odslouženo / neproběhlo, měsíční přehled per nemocnice a per lékař (varování nad 300 h/rok), export CSV.

Po registraci si uživatel na `/profil` zvolí roli nemocnice / lékař. Admina nastaví `npm run db:make-admin -- <email>` (uživatel se nejdřív zaregistruje).

## Struktura

- `app/actions.ts` – všechny zápisy (server actions); oprávnění podle role se kontrolují tady, čtení v `lib/queries.ts` („RLS“ ze zadání vynucená na serveru)
- `lib/shifts.ts` – čistá logika: číselníky, hodiny přes půlnoc, výdělek, filtr, měsíční součty, CSV (testy v `tests/`)
- `lib/access.ts` – profil a role přihlášeného uživatele; `lib/auth.ts` – Neon Auth
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); `seed.sql` – fiktivní data (3 nemocnice, 8 lékařů, 15 služeb); opakované nahrání je vrátí do výchozího stavu
- „Vzít službu“ je atomické: `UPDATE … WHERE status = 'free'` + unikátní index na aktivní rezervaci

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole
npm install
npm run db:migrate && npm run db:seed
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t smeny-lekari . && docker run -p 3000:3000 --env-file .env.local smeny-lekari` (při startu proběhnou migrace).

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, proměnné z `.env.example` jako *sensitive*. Denní obnovu demo dat spouští Vercel cron z `vercel.json`; potřebuje env `CRON_SECRET` (bez něj obnova neproběhne). V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro e-maily nebo domény z env `ALLOWED_EMAILS` (čárkami, např. `jan@firma.cz,@mildblue.cz`; na Vercelu typ *plain*, prázdné = nikdo se nezaregistruje, přihlášení existujících účtů funguje dál). Skutečnou kontrolu dělá blokující webhook Neon Auth `user.before_create` v `app/api/neon-auth-webhook/route.ts` (URL `https://<adresa appky>/api/neon-auth-webhook` se nastavuje v Neon Auth, *Settings → Better Auth → Webhooks*); kontrola v `app/api/auth` dává jen hezčí hlášku.
