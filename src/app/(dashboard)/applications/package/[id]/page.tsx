import { notFound } from "next/navigation";
import { z } from "zod";
import { getPackage } from "@/lib/domain/applications/package";
import { getActiveProfile } from "@/lib/domain/professional-profile/active";
import { getSendOptions } from "@/lib/domain/applications/send";
import { PackageWorkspace } from "@/components/features/applications/package-workspace";

export const dynamic = "force-dynamic";

export default async function PackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [pkg, { profiles }] = await Promise.all([getPackage(id), getActiveProfile()]);
  if (!pkg) notFound();
  const sendOptions = await getSendOptions(pkg);
  return <PackageWorkspace key={pkg.updatedAt} pkg={pkg} sendOptions={sendOptions} profiles={profiles.map((p) => ({ id: p.id, name: p.name }))} />;
}
