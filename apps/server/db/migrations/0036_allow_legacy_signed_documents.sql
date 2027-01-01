-- Historical deliveries imported from the previous system may not have a
-- signed PDF. They are represented by a document with no file; generated and
-- uploaded documents keep requiring their file and integrity metadata.

alter table public.signed_documents
  drop constraint signed_documents_kind_check;

alter table public.signed_documents
  add constraint signed_documents_kind_check
  check (kind in ('generated', 'uploaded', 'legacy'));

alter table public.signed_documents
  alter column file_path drop not null,
  alter column file_sha256 drop not null;

alter table public.signed_documents
  drop constraint signed_documents_generated_fields_check;

alter table public.signed_documents
  add constraint signed_documents_generated_fields_check check (
    kind in ('uploaded', 'legacy')
    or (
      template_id is not null
      and template_version is not null
      and legal_snapshot is not null
    )
  );

alter table public.signed_documents
  add constraint signed_documents_file_consistency check (
    (
      kind = 'legacy'
      and file_path is null
      and file_sha256 is null
    )
    or (
      kind in ('generated', 'uploaded')
      and file_path is not null
      and file_sha256 is not null
    )
  );
