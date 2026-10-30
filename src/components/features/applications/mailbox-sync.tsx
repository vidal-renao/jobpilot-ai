"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { enableResponseContent } from "@/app/(dashboard)/responses/actions";
export function MailboxSync({enabled,connected}:{enabled:boolean;connected:boolean}) {
 const t=useI18n(); const router=useRouter(); const busy=useRef(false);
 const [pending,setPending]=useState(false); const [notice,setNotice]=useState(""); const [error,setError]=useState("");
 const sync=useCallback(async (manual=false,history=false)=>{
  if(busy.current || !connected) return;
  busy.current=true; setPending(true);
  try {
   const response=await fetch("/api/integrations/microsoft/sync" + (history ? "?history=1" : ""),{method:"POST"});
   const result=await response.json() as {error?:string;events?:number;errors?:number};
   if(!response.ok) {
    if(response.status!==429 || manual) setError(result.error ?? t("No se pudo leer el correo."));
   } else {
    setError(result.errors ? t("Alguna cuenta no se ha podido leer. Revisa su conexión.") : "");
    setNotice(t("Lectura completada") + " · " + (result.events ?? 0) + " " + t("respuestas nuevas"));
    router.refresh();
   }
  } catch {setError(t("No se pudo leer el correo."));}
  finally {busy.current=false;setPending(false);}
 },[connected,router,t]);
 useEffect(()=>{
  if(!enabled || !connected) return;
  const check=()=>{if(document.visibilityState==="visible") void sync();};
  check(); const timer=window.setInterval(check,5*60*1000);
  document.addEventListener("visibilitychange",check);
  return ()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",check);};
 },[enabled,connected,sync]);
 const toggle=async()=>{
  setPending(true);setError("");
  try {const result=await enableResponseContent(!enabled); if(!result.success)setError(result.error);else router.refresh();}
  catch {setError(t("No se pudo guardar la preferencia."));}
  finally{setPending(false);}
 };
 return <section className="rounded-xl border border-slate-200 bg-white p-5">
  <h2 className="font-semibold">{t("Tus respuestas de Outlook y Hotmail")}</h2>
  <p className="mt-2 text-sm leading-6 text-slate-600">{t("Importa el asunto y el texto de los correos relacionados con tus candidaturas. Solo tú puedes consultarlos. No se copian adjuntos ni se envían respuestas automáticamente.")}</p>
  <p className="mt-2 text-xs leading-5 text-slate-500">{t("Lectura diaria y cada cinco minutos mientras esta pantalla esté abierta. No es una conexión en tiempo real.")}</p>
  <div className="mt-4 flex flex-wrap gap-3">
   {connected ? <>
    <button type="button" disabled={pending} onClick={()=>void toggle()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">{t(enabled ? "Dejar de copiar contenido nuevo" : "Activar respuestas con texto")}</button>
    <button type="button" disabled={pending} onClick={()=>void sync(true)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t(pending ? "Leyendo…" : "Actualizar respuestas")}</button>
   </> : <a href="/api/integrations/microsoft/connect" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">{t("Conectar Outlook / Hotmail")}</a>}
   {connected && <button type="button" disabled={pending} onClick={()=>void sync(true,true)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">{t("Revisar últimos 120 días")}</button>}
   <a href="/settings" className="rounded-lg px-3 py-2 text-sm text-blue-700 underline">{t("Gestionar cuentas")}</a>
  </div>
  {notice && <p role="status" className="mt-3 text-sm text-emerald-800">{notice}</p>}
  {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
 </section>;
}
