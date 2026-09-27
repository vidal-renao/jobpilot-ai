"use client";
import { useState, useTransition } from "react";
import { useI18n, useLocale } from "@/lib/i18n/provider";
import { changeLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/core";
function Flag({locale}:{locale:Locale}) {
 return <svg viewBox="0 0 30 20" width="21" height="14" aria-hidden="true" className="rounded-sm border border-black/10">
  {locale==="de"?<><path fill="#111" d="M0 0h30v7H0z"/><path fill="#d00" d="M0 7h30v7H0z"/><path fill="#ffce00" d="M0 14h30v6H0z"/></>:locale==="es"?<><path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/></>:<><path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" strokeWidth="5" d="m0 0 30 20m0-20L0 20"/><path stroke="#c8102e" strokeWidth="2" d="m0 0 30 20m0-20L0 20"/><path stroke="#fff" strokeWidth="7" d="M15 0v20M0 10h30"/><path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30"/></>}
 </svg>;
}
export function LanguageSwitcher(){
 const locale=useLocale();const t=useI18n();const [pending,start]=useTransition();const [error,setError]=useState(false);
 return <div><div role="group" aria-label={t("Idioma")} className="flex rounded-md border border-slate-200 p-0.5">
 {(["en","de","es"] as Locale[]).map(value=><button key={value} type="button" aria-label={{en:"English",de:"Deutsch",es:"Español"}[value]} aria-pressed={locale===value} disabled={pending} onClick={()=>start(async()=>{try{setError(false);await changeLocale(value);}catch{setError(true);}})} className={`flex h-9 items-center gap-1 rounded px-1.5 text-[11px] font-semibold ${locale===value?"bg-blue-50 text-blue-800":"text-slate-600 hover:bg-slate-50"}`}><Flag locale={value}/>{value.toUpperCase()}</button>)}
 </div>{error && <p role="alert">{t("No se pudo cambiar el idioma.")}</p>}</div>;
}
