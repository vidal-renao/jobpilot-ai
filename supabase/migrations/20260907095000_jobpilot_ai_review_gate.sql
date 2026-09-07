create table jobpilot.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references jobpilot.profiles(id) on delete cascade,
  kind text not null check (kind in ('document_extraction','profile_emphasis','cover_letter_draft','match_explanation')),
  source_document_id uuid references jobpilot.documents(id) on delete set null,
  target_table text,
  target_field text,
  proposed_value jsonb not null,
  reviewed_value jsonb,
  provider text not null,
  model text not null,
  prompt_version text not null,
  status text not null default 'pending' check (status in ('pending','approved','edited_and_approved','rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_suggestions_review_consistency check (
    (status='pending' and reviewed_at is null and reviewed_by is null)
    or (status<>'pending' and reviewed_at is not null and reviewed_by=user_id)
  )
);

create index ai_suggestions_user_status_created_idx
  on jobpilot.ai_suggestions(user_id,status,created_at desc);
create index ai_suggestions_source_document_idx
  on jobpilot.ai_suggestions(source_document_id) where source_document_id is not null;

alter table jobpilot.ai_suggestions enable row level security;
alter table jobpilot.ai_suggestions force row level security;

create policy ai_suggestions_select_own on jobpilot.ai_suggestions for select to authenticated
  using (user_id=(select auth.uid()));
create policy ai_suggestions_insert_own on jobpilot.ai_suggestions for insert to authenticated
  with check (user_id=(select auth.uid()) and status='pending' and reviewed_at is null and reviewed_by is null);
create policy ai_suggestions_update_own on jobpilot.ai_suggestions for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

grant select, insert, update on jobpilot.ai_suggestions to authenticated;
revoke delete on jobpilot.ai_suggestions from authenticated;

create trigger ai_suggestions_set_updated_at before update on jobpilot.ai_suggestions
for each row execute function jobpilot.set_updated_at();
