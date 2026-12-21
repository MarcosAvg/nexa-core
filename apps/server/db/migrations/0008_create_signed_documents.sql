-- Versioned responsiva templates and immutable signed documents. Files live
-- in the private volume; the database stores relative paths and metadata.
-- nexa_app only has SELECT and INSERT on signed_documents.

create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  content text not null,
  version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_templates_name_not_blank check (length(btrim(name)) > 0),
  constraint document_templates_content_not_blank check (length(btrim(content)) > 0),
  constraint document_templates_version_positive check (version > 0)
);

create unique index document_templates_name_lower_key
  on public.document_templates (lower(name));

create table public.signed_documents (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null,
  access_media_id uuid not null,
  assignment_id uuid not null,
  kind text not null,
  template_id uuid references public.document_templates (id) on delete restrict,
  template_version integer,
  content jsonb not null default '{}'::jsonb,
  legal_snapshot text,
  file_path text not null,
  file_sha256 text not null,
  signed_at timestamptz not null,
  recorded_by uuid not null references public.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint signed_documents_kind_check
    check (kind in ('generated', 'uploaded')),
  constraint signed_documents_generated_fields_check check (
    kind = 'uploaded'
    or (
      template_id is not null
      and template_version is not null
      and legal_snapshot is not null
    )
  ),
  constraint signed_documents_template_version_positive
    check (template_version is null or template_version > 0),
  constraint signed_documents_file_path_not_blank
    check (length(btrim(file_path)) > 0 and file_path not like '/%'),
  constraint signed_documents_file_sha256_check
    check (file_sha256 ~ '^[0-9a-f]{64}$'),
  constraint signed_documents_assignment_consistency
    foreign key (assignment_id, access_media_id, person_id)
    references public.media_assignments (id, media_id, person_id)
    on delete restrict
);

create index signed_documents_person_id_idx on public.signed_documents (person_id);
create index signed_documents_access_media_id_idx
  on public.signed_documents (access_media_id);
create index signed_documents_assignment_id_idx
  on public.signed_documents (assignment_id);

create function public.validate_delivered_media() returns trigger
language plpgsql as $$
begin
  if new.status = 'delivered'
    and (tg_op = 'INSERT' or old.status is distinct from 'delivered') then
    if not exists (
      select 1
      from public.signed_documents sd
      join public.media_assignments ma on ma.id = sd.assignment_id
      where ma.media_id = new.id
        and ma.ended_at is null
    ) then
      raise exception 'Delivered media requires a signed document for the active assignment';
    end if;
  end if;

  return new;
end;
$$;

create trigger document_templates_set_updated_at
before update on public.document_templates
for each row execute function public.set_updated_at();

create trigger access_media_validate_delivery
before insert or update of status on public.access_media
for each row execute function public.validate_delivered_media();

grant select, insert, update, delete on public.document_templates to nexa_app;
grant select, insert on public.signed_documents to nexa_app;
grant execute on function public.validate_delivered_media() to nexa_app;
