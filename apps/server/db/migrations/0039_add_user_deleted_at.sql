-- Tombstone for accounts with history that are deleted without removing the
-- row referenced by audit, tickets and signed documents.
alter table public.users add column deleted_at timestamptz;

drop index public.users_email_lower_key;

create unique index users_email_lower_key
  on public.users (lower(email))
  where deleted_at is null;
