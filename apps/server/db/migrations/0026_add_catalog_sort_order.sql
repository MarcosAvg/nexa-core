-- Manual ordering for catalogs that previously sorted alphabetically. Null
-- positions sort last, so new records append at the end of their group.

alter table public.organizational_units add column sort_order integer;
alter table public.schedules add column sort_order integer;
alter table public.media_types add column sort_order integer;
alter table public.document_templates add column sort_order integer;
