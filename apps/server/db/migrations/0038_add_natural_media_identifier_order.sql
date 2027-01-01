-- Natural ordering for media identifiers (for example MED-2 before MED-10).
create collation public.media_identifier_natural (
  provider = icu,
  locale = 'und-u-kn-true'
);
