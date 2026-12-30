-- Link responsiva templates to media types and store instance-wide data used
-- to autofill responsiva documents (organization, place, replacement cost and
-- timezone for the place-and-date line).

alter table public.document_templates
  add column media_type_id uuid references public.media_types (id) on delete restrict;

create unique index document_templates_media_type_key
  on public.document_templates (media_type_id)
  where media_type_id is not null;

create table public.instance_settings (
  id boolean primary key default true,
  organization_name text not null default '',
  city text not null default '',
  replacement_cost text not null default '',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instance_settings_single_row check (id),
  constraint instance_settings_timezone_not_blank check (length(btrim(timezone)) > 0)
);

insert into public.instance_settings (id) values (true);

create trigger instance_settings_set_updated_at
before update on public.instance_settings
for each row execute function public.set_updated_at();

grant select, update on public.instance_settings to nexa_app;
