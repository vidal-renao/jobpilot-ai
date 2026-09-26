import { listCvs } from "@/lib/domain/cvs";
import { getActiveProfile } from "@/lib/domain/professional-profile/active";
import { CvStudio } from "@/components/features/cvs/cv-studio";
export default async function CvsPage(){
  const [{profiles,active},versions]=await Promise.all([getActiveProfile(),listCvs()]);
  return <CvStudio key={active?.id ?? "none"} profiles={profiles} activeId={active?.id ?? ""} versions={versions}/>;
}
