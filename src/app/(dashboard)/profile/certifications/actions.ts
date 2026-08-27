"use server";

import { revalidatePath } from "next/cache";

import {
  createCertification,
  listCertifications,
  softDeleteCertification,
  updateCertification,
  type Certification,
} from "@/lib/domain/career-profile/certifications";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import {
  certificationSchema,
  type CertificationInput,
} from "@/lib/validations/career-profile";

export async function loadCertifications(): Promise<ActionResult<Certification[]>> {
  try {
    return actionOk(await listCertifications());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load certifications.");
  }
}

export async function addCertification(
  input: CertificationInput,
): Promise<ActionResult<Certification>> {
  const parsed = certificationSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createCertification(parsed.data);
    revalidatePath("/profile/certifications");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not add certification.");
  }
}

export async function editCertification(
  id: string,
  input: CertificationInput,
): Promise<ActionResult<Certification>> {
  const parsed = certificationSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateCertification(id, parsed.data);
    revalidatePath("/profile/certifications");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update certification.");
  }
}

export async function removeCertification(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteCertification(id);
    revalidatePath("/profile/certifications");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove certification.");
  }
}
