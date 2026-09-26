import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { CertificationInput } from "@/lib/validations/career-profile";

export interface Certification {
  id: string;
  name: string;
  issuingOrganization: string | null;
  issueDate: string | null;
  issueDateLabel: string | null;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
}

const SELECT_COLUMNS =
  "id, name, issuing_organization, issue_date, issue_date_label, expiry_date, credential_id, credential_url";

function mapRow(row: {
  id: string;
  name: string;
  issuing_organization: string | null;
  issue_date: string | null;
  issue_date_label: string | null;
  expiry_date: string | null;
  credential_id: string | null;
  credential_url: string | null;
}): Certification {
  return {
    id: row.id,
    name: row.name,
    issuingOrganization: row.issuing_organization,
    issueDate: row.issue_date,
    issueDateLabel: row.issue_date_label,
    expiryDate: row.expiry_date,
    credentialId: row.credential_id,
    credentialUrl: row.credential_url,
  };
}

export async function listCertifications(): Promise<Certification[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_certifications")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("issue_date", { ascending: false, nullsFirst: false });

  if (error) throw new DomainError(`Could not load certifications: ${error.message}`);
  return (data ?? []).map(mapRow);
}

export async function createCertification(
  input: CertificationInput,
): Promise<Certification> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_certifications")
    .insert({
      user_id: userId,
      name: input.name,
      issuing_organization: input.issuingOrganization ?? null,
      issue_date: input.issueDate ?? null,
      issue_date_label: input.issueDateLabel ?? null,
      expiry_date: input.expiryDate ?? null,
      credential_id: input.credentialId ?? null,
      credential_url: input.credentialUrl ?? null,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not add certification: ${error.message}`);
  return mapRow(data);
}

export async function updateCertification(
  id: string,
  input: CertificationInput,
): Promise<Certification> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_certifications")
    .update({
      name: input.name,
      issuing_organization: input.issuingOrganization ?? null,
      issue_date: input.issueDate ?? null,
      issue_date_label: input.issueDateLabel ?? null,
      expiry_date: input.expiryDate ?? null,
      credential_id: input.credentialId ?? null,
      credential_url: input.credentialUrl ?? null,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update certification: ${error.message}`);
  if (!data) throw new DomainError("Certification not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteCertification(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("master_certifications")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove certification: ${error.message}`);
}
