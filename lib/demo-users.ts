import { randomBytes, scrypt } from "node:crypto";
import { DEMO_ACCOUNTS, type DemoAccount } from "./demo-account.ts";

/**
 * Idempotentní založení demo účtů přímo v databázi, bez registrace přes HTTP.
 * Volá se (a) při buildu (scripts/demo-setup.mjs, po migracích) a (b) jako pojistka při
 * přihlášení demo účtu, které selže (app/api/auth/[...path]).
 *
 * Neon Auth (Managed Better Auth) drží uživatele ve schématu `neon_auth` téže databáze:
 * `neon_auth."user"` (e-mail, `"emailVerified"`) a `neon_auth.account` (`"providerId"` = 'credential',
 * `password` = hash). Hash je ve formátu Better Auth (`@better-auth/utils/password`):
 * `<salt hex>:<scrypt(heslo NFKC, salt jako text, N=16384, r=16, p=1, 64 B) hex>`.
 * Přímý zápis nespouští webhook `user.before_create` (ALLOWED_EMAILS) a e-mail se rovnou
 * označí jako ověřený, takže přihlášení projde i se zapnutým ověřováním e-mailů.
 * Heslo se při každém volání srovná s DEMO_PASSWORD (po změně env se přepíše).
 *
 * Každý demo účet dostane i profil se správnou rolí (provozovatel, nemocnice, schválený lékař)
 * a zobrazované jméno z DEMO_ACCOUNTS (starší výchozí jména „MUDr. Demo Lékař“ / „Demo nemocnice Lesná“ se přepíšou).
 * Pracuje jen s ukázkovými daty demo účtů.
 */

/** Stačí pg Client / PoolClient. */
export type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

const SCRYPT = { N: 16384, r: 16, p: 1, dkLen: 64 } as const;

function scryptKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      SCRYPT.dkLen,
      { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 128 * SCRYPT.N * SCRYPT.r * 2 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}

/** Hash hesla ve formátu Better Auth. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scryptKey(password, salt)).toString("hex")}`;
}

/** Odpovídá heslo hashi ve formátu Better Auth? */
export async function verifyPassword(hash: string | null | undefined, password: string): Promise<boolean> {
  const [salt, key] = (hash ?? "").split(":");
  if (!salt || !key) return false;
  return (await scryptKey(password, salt)).toString("hex") === key;
}

/** Založí / opraví demo účty v neon_auth a jejich profily. Vrací e-maily nově založených účtů. */
export async function ensureDemoUsers(client: Queryable, password: string, accounts: DemoAccount[] = DEMO_ACCOUNTS) {
  if (!password) throw new Error("Chybí DEMO_PASSWORD");
  const created: string[] = [];
  await client.query("BEGIN");
  try {
    // Souběžný build a přihlášení se nepotkají.
    await client.query("SELECT pg_advisory_xact_lock(727273)");
    for (const account of accounts) {
      const userId = await ensureAuthUser(client, account, password, created);
      await ensureDemoProfile(client, userId, account);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
  return created;
}

async function ensureAuthUser(client: Queryable, account: DemoAccount, password: string, created: string[]) {
  let [user] = (await client.query(`SELECT id::text AS id FROM neon_auth."user" WHERE lower(email) = $1`, [account.email])).rows;
  if (!user) {
    [user] = (
      await client.query(
        `INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), $1, $2, true, now(), now())
         RETURNING id::text AS id`,
        [account.name, account.email],
      )
    ).rows;
    created.push(account.email);
  } else {
    await client.query(
      `UPDATE neon_auth."user" SET "emailVerified" = true, name = $2
       WHERE id::text = $1 AND ("emailVerified" IS NOT true OR name IS DISTINCT FROM $2)`,
      [user.id, account.name],
    );
  }
  const userId = String(user.id);

  const [credential] = (
    await client.query(
      `SELECT id::text AS id, password FROM neon_auth.account WHERE "userId"::text = $1 AND "providerId" = 'credential'`,
      [userId],
    )
  ).rows;
  if (!credential) {
    await client.query(
      `INSERT INTO neon_auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
       SELECT gen_random_uuid(), u.id, 'credential', u.id, $2, now(), now() FROM neon_auth."user" u WHERE u.id::text = $1`,
      [userId, await hashPassword(password)],
    );
  } else if (!(await verifyPassword(credential.password as string | null, password))) {
    await client.query(`UPDATE neon_auth.account SET password = $2, "updatedAt" = now() WHERE id::text = $1`, [
      credential.id,
      await hashPassword(password),
    ]);
  }
  return userId;
}

/**
 * Profil demo účtu s rolí danou v kódu (DEMO_ACCOUNTS). Když má účet z dřívějška jinou roli
 * (např. starší demo/demo dostal roli lékaře), jeho ukázkové záznamy v jiné roli se smažou.
 */
export async function ensureDemoProfile(client: Queryable, userId: string, account: DemoAccount) {
  const [profile] = (await client.query(`SELECT role FROM profiles WHERE user_id = $1`, [userId])).rows;
  if (profile && profile.role !== account.role) {
    await removeOtherRoleData(client, userId, account.role);
    await client.query(`UPDATE profiles SET role = $2, email = $3 WHERE user_id = $1`, [userId, account.role, account.email]);
    await client.query(`DELETE FROM demo_seeded WHERE user_id = $1`, [userId]); // ukázková data znovu pro novou roli
  }
  if (!profile) {
    await client.query(`INSERT INTO profiles (user_id, role, email) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING`, [
      userId,
      account.role,
      account.email,
    ]);
  }
  if (account.role === "hospital") {
    await client.query(
      `INSERT INTO hospitals (user_id, name, department, contact_name, phone, email, city, region)
       VALUES ($1, $2, 'Interní oddělení', 'MUDr. Hana Horáková', '+420 600 000 000', $3, 'Lesná', 'Vysočina')
       ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, contact_name = EXCLUDED.contact_name
       WHERE hospitals.name = 'Demo nemocnice Lesná'`, // starší výchozí jméno → nové; vlastní úpravy zůstanou
      [userId, account.name, account.email],
    );
  }
  if (account.role === "doctor") {
    await client.query(
      `INSERT INTO doctors (user_id, name, specialty, attested, attested_year, phone, email, city, note, terms_accepted, approved)
       VALUES ($1, $2, 'Interna', true, 2014, '+420 700 000 000', $3, 'Praha', 'Ukázkový lékař, předem schválený.', true, true)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, account.name, account.email],
    );
    await client.query(`UPDATE doctors SET approved = true WHERE user_id = $1 AND NOT approved`, [userId]);
    // Starší výchozí jméno → nové; vlastní úpravy zůstanou (denní obnova profil stejně založí znovu).
    await client.query(`UPDATE doctors SET name = $2 WHERE user_id = $1 AND name = 'MUDr. Demo Lékař'`, [userId, account.name]);
  }
}

async function removeOtherRoleData(client: Queryable, userId: string, role: DemoAccount["role"]) {
  if (role !== "doctor") {
    const doctor = `(SELECT id FROM doctors WHERE user_id = $1)`;
    const claimed = `(SELECT shift_id FROM shift_claims WHERE doctor_id IN ${doctor})`;
    // Ukázkové služby, které dostal jako lékař, zmizí; ostatní jím vzaté služby se uvolní.
    await client.query(
      `CREATE TEMP TABLE demo_role_doomed ON COMMIT DROP AS
       SELECT s.id FROM shifts s JOIN hospitals h ON h.id = s.hospital_id
       WHERE s.id IN ${claimed} AND h.user_id LIKE 'seed-%' AND s.id::text NOT LIKE '30000000-%'`,
      [userId],
    );
    await client.query(`UPDATE shifts SET status = 'free' WHERE status IN ('reserved', 'confirmed') AND id IN ${claimed}`, [userId]);
    await client.query(`DELETE FROM shift_claims WHERE doctor_id IN ${doctor}`, [userId]);
    await client.query(`DELETE FROM shifts WHERE id IN (SELECT id FROM demo_role_doomed)`);
    await client.query(`DROP TABLE demo_role_doomed`);
    await client.query(`DELETE FROM doctors WHERE user_id = $1`, [userId]);
  }
  if (role !== "hospital") {
    const own = `(SELECT s.id FROM shifts s JOIN hospitals h ON h.id = s.hospital_id WHERE h.user_id = $1)`;
    await client.query(`DELETE FROM shift_claims WHERE shift_id IN ${own}`, [userId]);
    await client.query(`DELETE FROM shifts WHERE id IN ${own}`, [userId]);
    await client.query(`DELETE FROM hospitals WHERE user_id = $1`, [userId]);
  }
}
