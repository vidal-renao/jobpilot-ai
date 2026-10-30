-- Owner-reviewed historical reply links; no application status is inferred by this operation.
alter table jobpilot.application_mail_events add column if not exists reviewed_at timestamptz;
create or replace function jobpilot.review_application_mail_event(p_event uuid,p_job uuid,p_kind text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); previous_job uuid; previous_kind text; previous_review timestamptz;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if p_kind is null or p_kind not in ('sent','received','interview','rejected') then raise exception 'Invalid event kind'; end if;
 select job_id,kind,reviewed_at into previous_job,previous_kind,previous_review
 from jobpilot.application_mail_events where id=p_event and user_id=uid for update;
 if not found then raise exception 'Reply not available'; end if;
 if not exists(select 1 from jobpilot.applications a join jobpilot.jobs j on j.id=a.job_id
   where a.user_id=uid and a.job_id=p_job and (j.owner_user_id is null or j.owner_user_id=uid))
 then raise exception 'Application not available'; end if;
 if previous_review is not null and previous_job=p_job and previous_kind=p_kind then return; end if;
 update jobpilot.application_mail_events set job_id=p_job,kind=p_kind,reviewed_at=now() where id=p_event and user_id=uid;
 if previous_job<>p_job then
  insert into jobpilot.notes(user_id,job_id,body) values(uid,previous_job,'Se ha revisado la vinculación de un correo a otra candidatura. Comprueba el estado anterior.');
 end if;
 insert into jobpilot.notes(user_id,job_id,body) values(uid,p_job,'Correo vinculado y tipo de respuesta confirmados manualmente. Revisa el estado de la candidatura.');
end $$;
revoke all on function jobpilot.review_application_mail_event(uuid,uuid,text) from public,anon,service_role;
grant execute on function jobpilot.review_application_mail_event(uuid,uuid,text) to authenticated;
