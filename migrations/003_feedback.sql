-- Zpětná vazba z appky (tlačítko „Zpětná vazba“, otázky po akci, poptávka z prázdného výpisu).
-- Kromě zápisu sem se (s env FEEDBACK_GITHUB_TOKEN) zakládá i issue v soukromém repu se zpětnou vazbou.
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- bug / idea / impression = panel; question = otázka po akci (palec); demand = „jakou službu hledáte“
  kind text NOT NULL CHECK (kind IN ('bug', 'idea', 'impression', 'question', 'demand')),
  -- u otázek: kde se ptáme (např. after_claim, after_create, empty_search)
  context text NOT NULL DEFAULT '',
  rating smallint CHECK (rating IN (-1, 1)),
  message text NOT NULL DEFAULT '',
  author text NOT NULL DEFAULT '',       -- nepovinné „Kdo jste“
  ref text NOT NULL DEFAULT '',          -- ?od=jmeno (cookie)
  user_id text,
  user_email text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT '',         -- role přihlášeného (admin / hospital / doctor), jinak prázdné
  page text NOT NULL DEFAULT '',
  version text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  viewport text NOT NULL DEFAULT '',
  last_error text NOT NULL DEFAULT '',
  issue_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_created ON feedback (created_at DESC);
