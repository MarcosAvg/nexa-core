-- Platform identity and sessions. Domain tables are intentionally absent: the
-- business model is still being defined in docs/concepts/negocio.md.

create table public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_not_blank check (length(btrim(email)) > 0),
  constraint users_full_name_not_blank check (length(btrim(full_name)) > 0)
);

create unique index users_email_lower_key on public.users (lower(email));

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  constraint sessions_token_hash_not_blank check (length(token_hash) > 0)
);

create index sessions_user_id_idx on public.sessions (user_id);
create index sessions_expires_at_idx on public.sessions (expires_at);

create table public.login_attempts (
  id bigint generated always as identity primary key,
  identifier text not null,
  ip_address text,
  successful boolean not null default false,
  attempted_at timestamptz not null default now()
);

create index login_attempts_identifier_idx
  on public.login_attempts (identifier, attempted_at desc);
create index login_attempts_ip_idx
  on public.login_attempts (ip_address, attempted_at desc);

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();
