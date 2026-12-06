-- Značka, že uživatel už dostal ukázková data (lib/demo-data.ts). Primární klíč zaručí,
-- že se při souběžných požadavcích založí jen jednou; když je uživatel změní, nevrátí se.
CREATE TABLE demo_seeded (
  user_id text PRIMARY KEY,
  seeded_at timestamptz NOT NULL DEFAULT now()
);
