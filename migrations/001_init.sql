-- Marketplace lékařských služeb. Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.

-- Role a e-mail přihlášeného uživatele. Admina nastavuje skript scripts/make-admin.mjs.
CREATE TABLE profiles (
  user_id text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('admin', 'hospital', 'doctor')),
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE hospitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL UNIQUE,
  name text NOT NULL,
  department text NOT NULL DEFAULT '',
  contact_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  city text NOT NULL,
  region text NOT NULL
);

CREATE TABLE doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL UNIQUE,
  name text NOT NULL,
  specialty text NOT NULL,
  attested boolean NOT NULL DEFAULT false,
  attested_year integer,
  phone text NOT NULL,
  email text NOT NULL,
  city text NOT NULL,
  note text NOT NULL DEFAULT '',
  terms_accepted boolean NOT NULL DEFAULT false,
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Služba. time_to < time_from znamená konec další den (např. 18:00–06:00).
CREATE TABLE shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id uuid NOT NULL REFERENCES hospitals(id),
  specialty text NOT NULL,
  attestation_req text NOT NULL CHECK (attestation_req IN ('attested', 'supervised', 'both')),
  position integer NOT NULL CHECK (position IN (1, 2)),
  date date NOT NULL,
  time_from time NOT NULL,
  time_to time NOT NULL,
  rate_type text NOT NULL CHECK (rate_type IN ('hour', 'fixed')),
  rate integer NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'free'
    CHECK (status IN ('free', 'reserved', 'confirmed', 'done', 'missed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shifts_status_date ON shifts (status, date);

CREATE TABLE shift_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid NOT NULL REFERENCES shifts(id),
  doctor_id uuid NOT NULL REFERENCES doctors(id),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled'))
);
-- Pojistka v databázi: služba má nejvýš jednu aktivní rezervaci.
CREATE UNIQUE INDEX shift_claims_one_active ON shift_claims (shift_id) WHERE status = 'active';
