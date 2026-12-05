// Udělá z registrovaného uživatele admina (provozovatele): npm run db:make-admin -- email@example.cz
import pg from "pg";

const email = process.argv[2];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rowCount } = await client.query(
  `INSERT INTO profiles (user_id, role, email)
   SELECT id::text, 'admin', email FROM neon_auth."user" WHERE email = $1
   ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`,
  [email],
);
await client.end();
console.log(rowCount ? `admin: ${email}` : `uživatel ${email} nenalezen`);
