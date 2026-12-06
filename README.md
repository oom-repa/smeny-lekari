# Služby lékařů (smeny-lekari)

Marketplace lékařských služeb (PoC): nemocnice vypíše službu, lékař si ji jedním klikem vezme, provozovatel (admin) potvrdí a na konci měsíce vidí podklady k fakturaci a výplatám. Smlouvy a peníze běží mimo systém. Zadání: https://trello.com/c/LAYZIkjt

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

Vyzkoušení: na přihlašovací stránce stačí jméno `demo` a heslo `demo`; server je přeloží na demo účet `demo@smeny-lekari-demo.cz` (role admin) a jeho heslo bere z env `DEMO_PASSWORD` (`lib/demo-account.ts`).

Každý uživatel dostane po přihlášení jednou ukázková data (`lib/demo-data.ts`, značka v tabulce `demo_seeded`): bez profilu roli lékaře (čeká na schválení) a 3 služby ve fiktivních nemocnicích ze seedu, lékař bez služeb tytéž služby, nemocnice bez služeb 3 volné služby.

## Role a stránky

- **Nemocnice** (`/nemocnice`, `/nemocnice/nova`): profil, vypisování služeb (i přes půlnoc, např. 18:00–06:00), stav služeb, lékař se zobrazí až po potvrzení.
- **Lékař** (`/sluzby`, `/moje`): volné služby s filtrem (odbornost, kraj, datum, min. Kč/h), „Vzít službu“, moje služby s orientačním výdělkem. Kontakt na nemocnici až po schválení účtu a potvrzení rezervace.
- **Admin** (`/admin`, `/admin/prehled`): schvalování lékařů, potvrzení rezervací, odslouženo / neproběhlo, měsíční přehled per nemocnice a per lékař (varování nad 300 h/rok), export CSV.

Po registraci si uživatel na `/profil` zvolí roli nemocnice / lékař. Admina nastaví `npm run db:make-admin -- <email>` (uživatel se nejdřív zaregistruje).

## Struktura

- `app/actions.ts` – všechny zápisy (server actions); oprávnění podle role se kontrolují tady, čtení v `lib/queries.ts` („RLS“ ze zadání vynucená na serveru)
- `lib/shifts.ts` – čistá logika: číselníky, hodiny přes půlnoc, výdělek, filtr, měsíční součty, CSV (testy v `tests/`)
- `lib/access.ts` – profil a role přihlášeného uživatele; `lib/auth.ts` – Neon Auth
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); `seed.sql` – fiktivní data (3 nemocnice, 8 lékařů, 15 služeb)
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

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro e-maily nebo domény z env `ALLOWED_EMAILS` (čárkami, např. `jan@firma.cz,@mildblue.cz`; na Vercelu typ *plain*, prázdné = nikdo se nezaregistruje, přihlášení existujících účtů funguje dál). Skutečnou kontrolu dělá blokující webhook Neon Auth `user.before_create` v `app/api/neon-auth-webhook/route.ts` (URL `https://<adresa appky>/api/neon-auth-webhook` se nastavuje v Neon Auth, *Settings → Better Auth → Webhooks*); kontrola v `app/api/auth` dává jen hezčí hlášku.
