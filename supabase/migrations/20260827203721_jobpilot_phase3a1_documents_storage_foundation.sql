-- JobPilot AI — Phase 3A.1: Secure Document Data & Storage Foundation.
-- Scope: docs/DATABASE.md §6 (documents), docs/SECURITY.md §3/§6 (ADR-006 staged
-- upload trust model). PDF-only v1: application/pdf, max 5 MB, private bucket
-- `jobpilot-documents`, server-generated object path {user_id}/{document_id}.pdf.
-- No OCR, no AI, no malware scanning in this phase — those are reserved slots
-- in the state machine below, not implemented here.

-- ============================================================================
-- 1. jobpilot.documents
-- ============================================================================
create table jobpilot.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references jobpilot.profiles(id) on delete cascade,
  kind text not null default 'resume_upload'
    check (kind in ('resume_upload', 'certificate', 'other')),
  original_filename text not null,
  storage_bucket text not null default 'jobpilot-documents',
  storage_path text not null default '',
  mime_type_declared text not null
    check (mime_type_declared = 'application/pdf'),
  mime_type_detected text
    check (mime_type_detected is null or mime_type_detected = 'application/pdf'),
  file_size_bytes bigint not null
    check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  status text not null default 'uploaded'
    check (status in ('uploaded', 'validating', 'validated', 'processing', 'parsed', 'failed', 'rejected', 'quarantined')),
  rejection_reason text,
  extracted_text text,
  text_extracted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (storage_bucket, storage_path)
);

comment on table jobpilot.documents is
  'JobPilot AI — Phase 3A.1: uploaded resume/certificate metadata, staged upload trust model (ADR-006). docs/DATABASE.md §6. No OCR/AI/malware-scan pipeline reads or writes this table yet.';

create or replace function jobpilot.set_document_storage_path()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.storage_bucket := 'jobpilot-documents';
  new.storage_path := new.user_id::text || '/' || new.id::text || '.pdf';
  return new;
end;
$$;

create trigger documents_set_storage_path
  before insert on jobpilot.documents
  for each row
  execute function jobpilot.set_document_storage_path();

create trigger documents_set_updated_at
  before update on jobpilot.documents
  for each row
  execute function jobpilot.set_updated_at();

-- ============================================================================
-- 2. RLS — enable + force
-- ============================================================================
alter table jobpilot.documents enable row level security;
alter table jobpilot.documents force row level security;

create policy documents_select_own
  on jobpilot.documents
  for select
  to authenticated
  using (user_id = auth.uid());

create policy documents_insert_own
  on jobpilot.documents
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy documents_update_own
  on jobpilot.documents
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ============================================================================
-- 3. Grants — least privilege, column-restricted UPDATE for system-owned fields
-- ============================================================================
grant usage on schema jobpilot to authenticated;
grant select, insert on jobpilot.documents to authenticated;
grant update (deleted_at) on jobpilot.documents to authenticated;
grant select, insert, update, delete on jobpilot.documents to service_role;

-- ============================================================================
-- 4. Storage — private bucket, PDF-only, 5 MB limit
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jobpilot-documents', 'jobpilot-documents', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

create policy jobpilot_documents_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'jobpilot-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy jobpilot_documents_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'jobpilot-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy jobpilot_documents_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'jobpilot-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'jobpilot-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy jobpilot_documents_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'jobpilot-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
