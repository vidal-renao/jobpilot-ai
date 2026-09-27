
import { getTranslator } from "@/lib/i18n/server";
import { notFound } from "next/navigation";
import { getCv } from "@/lib/domain/cvs";
import { z } from "zod";
export default async function CvPage({params}:{params:Promise<{id:string}>}) {
  const t = await getTranslator();
  const {id}=await params;if(!z.uuid().safeParse(id).success) notFound();
  const cv=await getCv(id);if(!cv) notFound();const {person,sections}=cv.snapshot;
  return <div className="grid gap-5"><a className="text-secondary underline" href={`/api/resumes/${id}/pdf`}>{t("Descargar esta versión en PDF")}</a>
    <article className="rounded-xl border bg-white p-6 text-slate-900 sm:p-10"><h1 className="text-3xl font-bold">{person.name}</h1><p className="mt-2 text-xl">{person.title}</p><p className="my-4 break-words text-sm text-slate-600">{person.contact.join(" · ")}</p><p className="whitespace-pre-line">{person.summary}</p>
      {sections.map((section)=><section key={section.title} className="mt-6"><h2 className="mb-3 border-b pb-2 text-lg font-semibold">{section.title}</h2>{section.items.map((item)=><div key={item.sourceId} className="mb-4"><h3 className="font-semibold">{item.label}</h3><p className="text-sm text-slate-600">{[item.detail,item.period].filter(Boolean).join(" · ")}</p>{item.body && <p className="mt-2 whitespace-pre-line">{item.body}</p>}{item.bullets.length>0 && <ul className="mt-2 list-disc pl-5">{item.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul>}</div>)}</section>)}
    </article></div>;
}
