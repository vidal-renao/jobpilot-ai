import { getSettings } from "@/lib/domain/settings";
import { listCvs } from "@/lib/domain/cvs";
import { getActiveProfile } from "@/lib/domain/professional-profile/active";
import { CvStudio } from "@/components/features/cvs/cv-studio";
export default async function CvsPage(){
  const [{profiles,active},versions,settings]=await Promise.all([getActiveProfile(),listCvs(),getSettings()]);
  return <CvStudio timezone={settings.timezone} key={active?.id ?? "none"} profiles={profiles} activeId={active?.id ?? ""} versions={versions}/>;
}
