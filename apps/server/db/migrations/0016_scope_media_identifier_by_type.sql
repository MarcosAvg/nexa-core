drop index if exists public.access_media_identifier_lower_key;

create unique index access_media_type_identifier_lower_key
  on public.access_media (media_type_id, lower(identifier))
  where identifier is not null;
