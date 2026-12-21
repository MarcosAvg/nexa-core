-- Least-privilege grants for the application role. The runner creates nexa_app
-- before applying migrations; the owner role keeps DDL and nexa_app never owns
-- schema objects.

revoke all on schema public from public;
revoke create on schema public from public;
grant usage on schema public to nexa_app;

grant select, insert, update, delete on public.users to nexa_app;
grant select, insert, update, delete on public.sessions to nexa_app;
grant select, insert on public.login_attempts to nexa_app;
grant usage, select on all sequences in schema public to nexa_app;

revoke execute on all functions in schema public from public;
grant execute on function public.set_updated_at() to nexa_app;
