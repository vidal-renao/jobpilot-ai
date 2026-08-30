-- Cover the master-record foreign keys used by Professional Profile junctions.
create index if not exists pp_certifications_master_certification_id_idx
  on jobpilot.pp_certifications(master_certification_id);
create index if not exists pp_education_master_education_id_idx
  on jobpilot.pp_education(master_education_id);
create index if not exists pp_languages_master_language_id_idx
  on jobpilot.pp_languages(master_language_id);
create index if not exists pp_skills_master_skill_id_idx
  on jobpilot.pp_skills(master_skill_id);
create index if not exists pp_work_experiences_master_work_experience_id_idx
  on jobpilot.pp_work_experiences(master_work_experience_id);
