-- Owner requested a private copy of application replies from connected Hotmail/Outlook.
-- Additive, JobPilot-only. Existing events and documents are retained.
alter table jobpilot.account_settings add column if not exists mail_content_enabled boolean not null default false;
alter table jobpilot.mail_connections add column if not exists content_scan_since timestamptz;
alter table jobpilot.application_mail_events
 add column if not exists mailbox_email text check (length(mailbox_email)<=320),
 add column if not exists sender text check (length(sender)<=320),
 add column if not exists subject text check (length(subject)<=1000),
 add column if not exists body_text text check (length(body_text)<=12000),
 add column if not exists web_url text check (length(web_url)<=4000);
alter table jobpilot.application_mail_events enable row level security;
alter table jobpilot.application_mail_events force row level security;
grant update (mailbox_email,sender,subject,body_text,web_url) on jobpilot.application_mail_events to service_role;
grant select, update (status,decided_at) on jobpilot.application_packages to service_role;
-- Existing owner-only SELECT policy and absence of client write grants remain unchanged.

create or replace function jobpilot.record_application_mail_event(
 p_user uuid, p_job uuid, p_message text, p_kind text, p_occurred timestamptz,
 p_mailbox text, p_sender text, p_subject text, p_body text, p_url text default null
) returns boolean language plpgsql security invoker set search_path='' as $$
declare
 current_status text; latest_event timestamptz; event_id uuid; copy_content boolean;
 target_status text; event_note text;
begin
 if p_kind is null or p_kind not in ('sent','received','interview','rejected')
  or p_message is null or length(p_message) not between 1 and 300
  or p_occurred is null or p_occurred > now()+interval '1 day'
  or p_mailbox is null or length(p_mailbox)>320
  or length(p_sender)>320 or length(p_subject)>1000 or length(p_body)>12000
  or (p_url is not null and (length(p_url)>4000 or p_url !~ '^https://outlook[.](live[.]com|office[.]com|office365[.]com)/'))
 then raise exception 'Invalid mail event'; end if;
 if not exists(select 1 from jobpilot.mail_connections where user_id=p_user and lower(account_email)=lower(p_mailbox) and status='active')
 then raise exception 'Mailbox not available'; end if;
 select status into current_status from jobpilot.applications where user_id=p_user and job_id=p_job for update;
 if not found then raise exception 'Application not available'; end if;
 select coalesce(mail_content_enabled,false) into copy_content from jobpilot.account_settings where user_id=p_user;
 copy_content := coalesce(copy_content,false);
 select max(occurred_at) into latest_event from jobpilot.application_mail_events where user_id=p_user and job_id=p_job;

 insert into jobpilot.application_mail_events(user_id,job_id,message_id,kind,occurred_at,mailbox_email,sender,subject,body_text,web_url)
 values(p_user,p_job,p_message,p_kind,p_occurred,lower(p_mailbox),
  case when copy_content then p_sender end,case when copy_content then p_subject end,
  case when copy_content then p_body end,case when copy_content then p_url end)
 on conflict(user_id,message_id) do nothing returning id into event_id;
 if event_id is null then
  -- Enrich a legacy metadata event only after consent, without repeating notes or state changes.
  if copy_content then
   update jobpilot.application_mail_events set
    mailbox_email=coalesce(mailbox_email,lower(p_mailbox)),
    sender=coalesce(sender,p_sender),subject=coalesce(subject,p_subject),
    body_text=coalesce(body_text,p_body),web_url=coalesce(web_url,p_url)
   where user_id=p_user and message_id=p_message and job_id=p_job and kind=p_kind;
  end if;
  return false;
 end if;
 event_note := case p_kind when 'sent' then 'Detectado en tu correo: candidatura enviada.'
  when 'received' then 'Detectado en tu correo: acuse de recibo de la empresa.'
  when 'interview' then 'Detectado en tu correo: invitación a entrevista.'
  else 'Detectado en tu correo: respuesta negativa.' end;
 insert into jobpilot.notes(user_id,job_id,body) values(p_user,p_job,event_note||' ('||(p_occurred at time zone 'UTC')::date||')');
 if current_status not in ('rejected','offer') and (latest_event is null or p_occurred>=latest_event) then
  target_status := case
   when p_kind='rejected' then 'rejected'
   when p_kind='interview' then 'interview'
   when current_status in ('not_applied','preparing') then 'applied'
   else current_status end;
  update jobpilot.applications set status=target_status,
   application_date=case when p_kind='sent' then coalesce(application_date,(p_occurred at time zone 'UTC')::date) else application_date end,
   follow_up_date=case when p_kind='sent' and current_status in ('not_applied','preparing') then (p_occurred at time zone 'UTC')::date+7 else follow_up_date end,
   updated_at=now()
  where user_id=p_user and job_id=p_job;
 end if;
 update jobpilot.application_packages set status='sent',decided_at=coalesce(decided_at,p_occurred)
 where user_id=p_user and job_id=p_job and status='draft';
 return true;
end $$;
revoke all on function jobpilot.record_application_mail_event(uuid,uuid,text,text,timestamptz,text,text,text,text,text) from public,anon,authenticated;
grant execute on function jobpilot.record_application_mail_event(uuid,uuid,text,text,timestamptz,text,text,text,text,text) to service_role;

-- Correct only a private, unsent vacancy. Never mutate a shared vacancy or sent history.
create or replace function jobpilot.correct_user_job_identity(p_job uuid,p_position text,p_company text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); company_ref uuid; application_status text;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if p_position is null or length(trim(p_position)) not between 3 and 200
  or p_company is null or length(trim(p_company)) not between 2 and 300 then raise exception 'Invalid vacancy identity'; end if;
 perform 1 from jobpilot.jobs where id=p_job and owner_user_id=uid for update;
 if not found then raise exception 'Private vacancy not available'; end if;
 if exists(select 1 from jobpilot.jobs j join jobpilot.companies c on c.id=j.company_id where j.id=p_job and j.position=trim(p_position) and c.name=trim(p_company)) then return; end if;
 select status into application_status from jobpilot.applications where user_id=uid and job_id=p_job for update;
 if application_status in ('applied','interview','rejected','offer')
  or exists(select 1 from jobpilot.application_packages where user_id=uid and job_id=p_job and status='sent')
 then raise exception 'Sent vacancy cannot be edited'; end if;
 insert into jobpilot.companies(name,slug)
 values(trim(p_company),'user-'||md5(lower(trim(p_company))))
 on conflict(slug) do nothing;
 select id into company_ref from jobpilot.companies where slug='user-'||md5(lower(trim(p_company)));
 update jobpilot.jobs set position=trim(p_position),company_id=company_ref where id=p_job and owner_user_id=uid;
 update jobpilot.application_packages set gaps=coalesce(gaps,'[]'::jsonb)||'["Regenera los documentos tras corregir la oferta."]'::jsonb where user_id=uid and job_id=p_job and status='draft';
end $$;
revoke all on function jobpilot.correct_user_job_identity(uuid,text,text) from public,anon,service_role;
grant execute on function jobpilot.correct_user_job_identity(uuid,text,text) to authenticated;
