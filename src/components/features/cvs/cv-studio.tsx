"use client";
import { useI18n, useLocale } from "@/lib/i18n/provider";

import Link from "next/link";
import { useState,useTransition } from "react";
import { useRouter } from "next/navigation";
import { generateCv,removeCv } from "@/app/(dashboard)/profile/resumes/actions";
import { SectionHeader } from "@/components/sections/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
export function CvStudio({profiles,activeId,versions,timezone}:{timezone:string;profiles:{id:string;name:string}[];activeId:string;versions:{id:string;title:string;created_at:string}[]}) {
  const t = useI18n(); const locale=useLocale();
  const [profileId,setProfileId]=useState(activeId);const [message,setMessage]=useState("");const [pending,startTransition]=useTransition();const router=useRouter();
  return <div className="grid gap-6"><SectionHeader title={t("Mis CVs")} description={t("Crea versiones descargables a partir de los datos seleccionados en cada perfil profesional.")}/>
    <Card><h2 className="font-semibold">{t("Crear una nueva versión")}</h2><p className="my-3 text-sm">{t("La versión conserva los datos de ese momento. Editar tu perfil después no modifica los CVs ya guardados.")}</p>
      {profiles.length ? <form className="flex flex-wrap items-end gap-3" onSubmit={(event)=>{event.preventDefault();startTransition(async()=>{
        try{const result=await generateCv(profileId);if(result.success){setMessage("CV guardado. Puedes revisarlo y descargar el PDF.");router.refresh();}else setMessage(result.error);}catch{setMessage("No se pudo generar el CV.");}
      });}}><label className="grid min-w-0 max-w-full gap-1">{t("Perfil profesional")}<select className="min-w-0 w-full max-w-full rounded border p-3" value={profileId} onChange={(e)=>setProfileId(e.target.value)}>{profiles.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><Button type="submit" loading={pending}>{t("Generar CV")}</Button></form>:<Link href="/profile/professional-profiles" className="text-secondary underline">{t("Crea tu primer perfil profesional")}</Link>}
      {profileId && <Link className="mt-3 block text-sm text-secondary underline" href={`/profile/professional-profiles/${profileId}`}>{t("Revisar los datos incluidos en este perfil")}</Link>}
    </Card>
    {message && <p role="status">{t(message)}</p>}
    <h2 className="text-lg font-semibold">{t("Versiones guardadas")}</h2>
    {!versions.length && <p>{t("Aún no has generado ningún CV. Selecciona un perfil para crear el primero.")}</p>}
    {versions.map((cv)=><Card key={cv.id}><h3 className="font-semibold">{cv.title}</h3><p className="text-sm text-on-surface-variant">{new Date(cv.created_at).toLocaleDateString(locale,{timeZone:timezone})}</p>
      <div className="mt-3 flex flex-wrap gap-4"><Link className="text-secondary underline" href={`/profile/resumes/${cv.id}`}>{t("Revisar CV")}</Link><a className="text-secondary underline" href={`/api/resumes/${cv.id}/pdf`}>{t("Descargar PDF")}</a>
        <button disabled={pending} className="text-sm underline" onClick={()=>startTransition(async()=>{try{const r=await removeCv(cv.id);setMessage(r.success?"CV archivado.":r.error);router.refresh();}catch{setMessage("No se pudo archivar.");}})}>{t("Archivar")}</button>
      </div></Card>)}
  </div>;
}
