create or replace function jobpilot.dashboard_payload()
returns jsonb
language sql
stable
security invoker
set search_path = jobpilot, public
as $$
select jsonb_build_object(
  'activeJobs', (select count(*) from jobpilot.jobs j where j.status = 'active'),
  'bestMatch', coalesce((select max(jm.match_score) from jobpilot.job_matches jm join jobpilot.jobs j on j.id = jm.job_id where j.status = 'active'), 0),
  'activeSources', (select count(*) from jobpilot.source_registry s where s.status = 'active'),
  'appliedCount', (select count(*) from jobpilot.applications a where a.user_id = (select auth.uid()) and a.status in ('applied','interview','offer')),
  'interviewCount', (select count(*) from jobpilot.applications a where a.user_id = (select auth.uid()) and a.status = 'interview'),
  'topMatches', coalesce((
    select jsonb_agg(to_jsonb(x) order by x."matchScore" desc)
    from (
      select jm.job_id as "jobId", jm.match_score as "matchScore", jm.recommendation,
             jm.why_match as "whyMatch", j.position, j.location, j.source_name as "sourceName",
             c.name as company
      from jobpilot.job_matches jm
      join jobpilot.jobs j on j.id = jm.job_id and j.status = 'active'
      join jobpilot.companies c on c.id = j.company_id
      order by jm.match_score desc
      limit 5
    ) x
  ), '[]'::jsonb),
  'sources', coalesce((
    select jsonb_agg(jsonb_build_object('slug',s.slug,'name',s.name,'status',s.status,'lastIngestedAt',s.last_ingested_at) order by s.name)
    from jobpilot.source_registry s
  ), '[]'::jsonb),
  'lastRun', (
    select to_jsonb(r) from (
      select started_at as "startedAt", completed_at as "completedAt", jobs_discovered as "jobsDiscovered",
             jobs_validated as "jobsValidated", jobs_active as "jobsActive"
      from jobpilot.search_runs order by started_at desc limit 1
    ) r
  )
);
$$;

create or replace function jobpilot.jobs_payload()
returns jsonb
language sql
stable
security invoker
set search_path = jobpilot, public
as $$
select jsonb_build_object(
  'jobs', coalesce((
    select jsonb_agg(to_jsonb(x) order by x."sortDate" desc, x.score desc nulls last)
    from (
      select j.id, j.position, c.name as company, j.location, j.canton,
             j.contract_type as "contractType", j.workload, j.work_model as "workModel",
             coalesce(j.required_languages, '{}'::text[]) as languages,
             coalesce(j.key_skills, '{}'::text[]) as skills,
             j.date_posted as "datePosted", j.first_seen_at as "firstSeenAt", j.salary,
             j.source_name as "sourceName", j.direct_job_url as "directJobUrl",
             j.description_summary as summary, jm.match_score as score,
             jm.recommendation, jm.why_match as "whyMatch", coalesce(jm.gaps, '{}'::text[]) as gaps,
             (f.job_id is not null) as "isFavorite",
             coalesce(a.status, 'not_applied') as "applicationStatus",
             a.application_date as "applicationDate",
             coalesce(j.date_posted::timestamptz, j.first_seen_at) as "sortDate"
      from jobpilot.jobs j
      join jobpilot.companies c on c.id = j.company_id
      left join jobpilot.job_matches jm on jm.job_id = j.id
      left join jobpilot.favorites f on f.job_id = j.id and f.user_id = (select auth.uid())
      left join jobpilot.applications a on a.job_id = j.id and a.user_id = (select auth.uid())
      where j.status = 'active'
    ) x
  ), '[]'::jsonb),
  'sources', coalesce((
    select jsonb_agg(jsonb_build_object('slug',s.slug,'name',s.name,'ingestion_mode',s.ingestion_mode,'status',s.status,'last_ingested_at',s.last_ingested_at) order by s.name)
    from jobpilot.source_registry s
  ), '[]'::jsonb),
  'lastRun', (
    select to_jsonb(r) from (
      select started_at, completed_at, jobs_discovered, jobs_validated, jobs_active, metadata
      from jobpilot.search_runs order by started_at desc limit 1
    ) r
  )
);
$$;

create or replace function jobpilot.applications_payload()
returns jsonb
language sql
stable
security invoker
set search_path = jobpilot, public
as $$
select jsonb_build_object(
  'items', coalesce((
    select jsonb_agg(to_jsonb(x) order by x."updatedAt" desc)
    from (
      select a.id, a.job_id as "jobId", j.position, c.name as company, j.location,
             a.status, a.application_date as "applicationDate", a.follow_up_date as "followUpDate",
             j.direct_job_url as "directJobUrl", a.updated_at as "updatedAt"
      from jobpilot.applications a
      join jobpilot.jobs j on j.id = a.job_id
      join jobpilot.companies c on c.id = j.company_id
      where a.user_id = (select auth.uid()) and a.status <> 'not_applied'
    ) x
  ), '[]'::jsonb)
);
$$;

grant execute on function jobpilot.dashboard_payload() to authenticated;
grant execute on function jobpilot.jobs_payload() to authenticated;
grant execute on function jobpilot.applications_payload() to authenticated;

create index if not exists documents_user_id_idx on jobpilot.documents(user_id);
create index if not exists master_certifications_user_id_idx on jobpilot.master_certifications(user_id);
create index if not exists master_education_user_id_idx on jobpilot.master_education(user_id);
create index if not exists master_work_experiences_user_id_idx on jobpilot.master_work_experiences(user_id);
create index if not exists master_languages_user_id_idx on jobpilot.master_languages(user_id);
create index if not exists master_skills_user_id_idx on jobpilot.master_skills(user_id);
create index if not exists professional_profiles_user_id_idx on jobpilot.professional_profiles(user_id);

alter policy documents_select_own on jobpilot.documents using (user_id = (select auth.uid()));
alter policy documents_insert_own on jobpilot.documents with check (user_id = (select auth.uid()));
alter policy documents_update_own on jobpilot.documents using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy profiles_select_own on jobpilot.profiles using (id = (select auth.uid()));
alter policy profiles_insert_own on jobpilot.profiles with check (id = (select auth.uid()));
alter policy profiles_update_own on jobpilot.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));
alter policy master_personal_info_select_own on jobpilot.master_personal_info using (user_id = (select auth.uid()));
alter policy master_personal_info_insert_own on jobpilot.master_personal_info with check (user_id = (select auth.uid()));
alter policy master_personal_info_update_own on jobpilot.master_personal_info using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy master_work_experiences_select_own on jobpilot.master_work_experiences using (user_id = (select auth.uid()));
alter policy master_work_experiences_insert_own on jobpilot.master_work_experiences with check (user_id = (select auth.uid()));
alter policy master_work_experiences_update_own on jobpilot.master_work_experiences using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy master_education_select_own on jobpilot.master_education using (user_id = (select auth.uid()));
alter policy master_education_insert_own on jobpilot.master_education with check (user_id = (select auth.uid()));
alter policy master_education_update_own on jobpilot.master_education using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy master_certifications_select_own on jobpilot.master_certifications using (user_id = (select auth.uid()));
alter policy master_certifications_insert_own on jobpilot.master_certifications with check (user_id = (select auth.uid()));
alter policy master_certifications_update_own on jobpilot.master_certifications using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy master_skills_select_own on jobpilot.master_skills using (user_id = (select auth.uid()));
alter policy master_skills_insert_own on jobpilot.master_skills with check (user_id = (select auth.uid()));
alter policy master_skills_update_own on jobpilot.master_skills using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy master_languages_select_own on jobpilot.master_languages using (user_id = (select auth.uid()));
alter policy master_languages_insert_own on jobpilot.master_languages with check (user_id = (select auth.uid()));
alter policy master_languages_update_own on jobpilot.master_languages using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy professional_profiles_select_own on jobpilot.professional_profiles using (user_id = (select auth.uid()));
alter policy professional_profiles_insert_own on jobpilot.professional_profiles with check (user_id = (select auth.uid()));
alter policy professional_profiles_update_own on jobpilot.professional_profiles using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop index if exists jobpilot.applications_user_job_unique;
