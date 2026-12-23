-- Optional contact email for personnel records. It is independent from the
-- local account email stored in users.

alter table public.personnel
  add column email text;

alter table public.personnel
  add constraint personnel_email_format check (
    email is null or (
      length(btrim(email)) > 0
      and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    )
  );
