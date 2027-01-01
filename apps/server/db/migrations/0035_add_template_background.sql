-- Optional full-page background image for a responsiva template. The binary
-- lives in the private file volume; the database stores only its relative path.

alter table public.document_templates
  add column background_file_path text;

alter table public.document_templates
  add constraint document_templates_background_path_check check (
    background_file_path is null
    or (
      length(btrim(background_file_path)) > 0
      and background_file_path not like '/%'
    )
  );
