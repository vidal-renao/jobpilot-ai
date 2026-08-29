create unique index if not exists applications_user_job_unique
  on jobpilot.applications(user_id, job_id);

create index if not exists applications_user_status_idx
  on jobpilot.applications(user_id, status);

create index if not exists favorites_user_created_idx
  on jobpilot.favorites(user_id, created_at desc);

create index if not exists jobs_status_posted_seen_idx
  on jobpilot.jobs(status, date_posted desc, first_seen_at desc);
