"use client";
import Link from "next/link";
import {useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {useI18n} from "@/lib/i18n/provider";
import {reviewReply} from "@/app/(dashboard)/responses/actions";
export function MailEventReview({eventId,kind,candidates,needsReview=false}:{eventId:string;kind:string;needsReview?:boolean;candidates:{jobId:string;position:string;company:string}[]}){
 const t=useI18n(),router=useRouter();const [jobId,setJobId]=useState(""),[type,setType]=useState(kind),[error,setError]=useState("");const [pending,start]=useTransition();
 return <details className={"mt-4 rounded-xl border p-4 " + (needsReview ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50")}>
 <summary className="cursor-pointer text-sm font-semibold text-amber-900">{t(needsReview ? "Vinculación por revisar" : "Revisar vinculación")}</summary>
 <p className="mt-2 text-sm leading-6 text-amber-900">{t(needsReview ? "No podemos confirmar que este correo pertenezca a la candidatura indicada. Lee el mensaje original y elige la candidatura correcta. El estado se revisa por separado en Candidaturas." : "Puedes confirmar o corregir la candidatura y el tipo de respuesta después de leer el mensaje. El estado se revisa por separado en Candidaturas.")}</p>
 <Link href="/applications" className="mt-2 inline-block text-sm text-blue-700 underline">{t("Si falta la candidatura, añádela en Candidaturas")}</Link>
 <div className="mt-3 flex flex-col gap-3">
 <label className="text-sm">{t("Candidatura correcta")}<select value={jobId} onChange={e=>setJobId(e.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-amber-300 bg-white p-2"><option value="">{t("Selecciona una candidatura")}</option>{candidates.map(c=><option key={c.jobId} value={c.jobId}>{c.company} · {c.position}</option>)}</select></label>
 <label className="text-sm">{t("Tipo de respuesta")}<select value={type} onChange={e=>setType(e.target.value)} className="mt-1 block w-full rounded-lg border border-amber-300 bg-white p-2">{[["sent","Candidatura enviada"],["received","Candidatura recibida"],["interview","Invitación a entrevista"],["rejected","Respuesta negativa"]].map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></label>
 <button type="button" disabled={!jobId || pending} onClick={()=>start(async()=>{setError("");try{const result=await reviewReply(eventId,jobId,type);if(!result.success)setError(result.error);else router.refresh();}catch{setError(t("No se pudo confirmar la vinculación."));}})} className="self-start rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("Confirmar vinculación")}</button>
 </div>{error && <p role="alert" className="mt-2 text-sm text-red-700">{t(error)}</p>}
 </details>;
}
