-- 1. "Passive understanding" is a real, non-CEFR level (e.g. Italian/Portuguese understood through Spanish).
--    Documents print it as such; it is never converted into a CEFR grade.
alter table jobpilot.master_languages drop constraint master_languages_proficiency_check;
alter table jobpilot.master_languages add constraint master_languages_proficiency_check
  check (proficiency in ('A1','A2','B1','B2','C1','C2','native','passive'));

-- 2. Contact person of an application (from the ad or entered by the user) for a personal salutation.
alter table jobpilot.application_packages add column contact jsonb
  check (contact is null or (jsonb_typeof(contact) = 'object' and octet_length(contact::text) <= 1000));

-- 3. Italian-speaking ads (Ticino) are detected as such; documents for them are produced in English.
alter table jobpilot.application_packages drop constraint application_packages_detected_locale_check;
alter table jobpilot.application_packages add constraint application_packages_detected_locale_check
  check (detected_locale in ('de','en','fr','it','es'));
