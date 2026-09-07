-- Recovered from the live migration history. This migration is already applied
-- to project upuhppsbolpdpaighzfq and is kept here so new environments are reproducible.
create table if not exists jobpilot.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references jobpilot.profiles(id) on delete cascade,
  kind text not null default 'resume_upload' check (kind in ('resume_upload','certificate','other')),
  original_filename text not null,
  storage_bucket text not null default 'jobpilot-documents',
  storage_path text not null default '',
  mime_type_declared text not null check (mime_type_declared = 'application/pdf'),
  mime_type_detected text check (mime_type_detected is null or mime_type_detected = 'application/pdf'),
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  status text not null default 'uploaded' check (status in ('uploaded','validating','validated','processing','parsed','failed','rejected','quarantined')),
  rejection_reason text,
  extracted_text text,
  text_extracted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (storage_bucket, storage_path)
);

create index if not exists documents_user_id_idx on jobpilot.documents(user_id);
alter table jobpilot.documents enable row level security;
alter table jobpilot.documents force row level security;

create policy documents_select_own on jobpilot.documents for select to authenticated
  using (user_id = (select auth.uid()));
create policy documents_insert_own on jobpilot.documents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy documents_update_own on jobpilot.documents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jobpilot-documents', 'jobpilot-documents', false, 5242880, array['application/pdf'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['application/pdf'];

create policy jobpilot_documents_select_own on storage.objects for select to authenticated
  using (bucket_id='jobpilot-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy jobpilot_documents_insert_own on storage.objects for insert to authenticated
  with check (bucket_id='jobpilot-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy jobpilot_documents_update_own on storage.objects for update to authenticated
  using (bucket_id='jobpilot-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
  with check (bucket_id='jobpilot-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy jobpilot_documents_delete_own on storage.objects for delete to authenticated
  using (bucket_id='jobpilot-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
