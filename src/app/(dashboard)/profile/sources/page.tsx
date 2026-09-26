import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
export default async function ProfileSourcesPage() {
  const userId = await requireUserId();
  const client = await createClient();
  const {data,error} = await client.from("profile_sources").select("id,title,source_url,extracted_text,imported_at").eq("user_id",userId).order("imported_at",{ascending:false});
  if (error) throw new Error("No se pudieron cargar las fuentes del perfil.");
  return <section className="space-y-5"><div><h1 className="text-2xl font-semibold">Fuentes de tu perfil</h1><p className="mt-2 text-sm text-on-surface-variant">Documentos originales utilizados para incorporar tu trayectoria. Puedes contrastarlos con tus datos y corregirlos desde cada sección del perfil. El texto original se conserva como referencia.</p></div>
    {!data?.length && <p className="rounded-xl border border-outline-variant p-5">Todavía no hay fuentes importadas. Puedes añadir tu trayectoria manualmente o subir un documento en Documentos para revisarlo.</p>}
    {data?.map(source=><article key={source.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5"><h2 className="font-semibold">{source.title}</h2>{/^https?:\/\//i.test(source.source_url) && <a href={source.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-secondary underline">Abrir fuente original ↗</a>}<details className="mt-4"><summary className="cursor-pointer font-medium">Consultar texto importado</summary><pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-6">{source.extracted_text}</pre></details></article>)}
  </section>;
}
