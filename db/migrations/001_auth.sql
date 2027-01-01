-- Login do admin. Nenhuma senha, código ou token fica em texto puro.
create table admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null, -- argon2id; o sal único de cada senha faz parte do hash
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Segunda etapa: um código por e-mail, de uso único.
create table login_challenges (
  id uuid primary key,
  admin_id uuid not null references admins (id) on delete cascade,
  code_hash text not null,
  attempts smallint not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz
);
create index login_challenges_admin on login_challenges (admin_id);

-- Permite encerrar uma sessão antes de o JWT vencer.
create table sessions (
  id uuid primary key,
  admin_id uuid not null references admins (id) on delete cascade,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_admin on sessions (admin_id);

-- A chave é um HMAC: o banco não guarda IP nem e-mail de quem tentou entrar.
create table rate_limits (
  key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);
