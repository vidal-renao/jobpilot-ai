
import { getTranslator } from "@/lib/i18n/server";
import Link from "next/link";
const steps = [
  ["1. Completa tu trayectoria", "Tus datos personales, empleos, estudios, cursos, idiomas y habilidades forman tu perfil maestro. Conserva las fechas conocidas y distingue empleo, formación y proyectos personales.", "/profile", "Abrir mi perfil"],
  ["2. Prepara tus enfoques profesionales", "Crea perfiles para distintos puestos. Cada uno selecciona datos de tu trayectoria sin duplicarlos. El selector superior determina las habilidades que se comparan con las ofertas.", "/profile/professional-profiles", "Gestionar perfiles"],
  ["3. Revisa tus documentos", "Sube documentos propios, revisa su extracción y acepta únicamente información correcta. Las sugerencias no se incorporan a tu trayectoria sin tu revisión.", "/documents", "Abrir documentos"],
  ["4. Crea y descarga un CV", "Elige un perfil y genera una versión con sus datos seleccionados. Revísala antes de descargar el PDF. Cada versión conserva los datos de ese momento; tras editar tu perfil, genera otra versión.", "/profile/resumes", "Crear un CV"],
  ["5. Organiza las oportunidades", "Filtra ofertas, guarda favoritas y cambia su estado. La coincidencia compara habilidades declaradas; no es una garantía de contratación. Comprueba la vigencia de cada anuncio en su web original.", "/jobs", "Buscar oportunidades"],
  ["6. Lleva el seguimiento", "Anota las fechas reales de envío y seguimiento. Cambiar una candidatura a Aplicado no envía nada al empleador. El envío se realiza por tu cuenta desde el anuncio original.", "/applications", "Mis candidaturas"],
  ["7. Ajusta tu cuenta", "Configura la zona horaria y el orden de las ofertas, exporta tus datos o cierra la sesión de este navegador. El correo de contacto de un CV puede ser distinto del correo con el que accedes.", "/settings", "Abrir ajustes"],
] as const;
export default async function HelpPage() {
  const t = await getTranslator();
  return <div className="space-y-6"><header><h1 className="text-3xl font-semibold">{t("Ayuda de JobPilot")}</h1><p className="mt-2 text-on-surface-variant">{t("De tu trayectoria a una candidatura preparada, paso a paso.")}</p></header><div className="grid gap-4 md:grid-cols-2">{steps.map(([title,body,href,label])=><section key={href} className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5"><h2 className="text-lg font-semibold">{t(title)}</h2><p className="my-3 text-sm leading-6 text-on-surface-variant">{t(body)}</p><Link href={href} className="font-medium text-secondary underline">{t(label)} →</Link></section>)}</div><section className="rounded-2xl border border-outline-variant p-5"><h2 className="font-semibold">{t("Si no puedes entrar")}</h2><p className="mt-2 text-sm leading-6">{t("Usa tu correo de registro, no tu nombre. Revisa posibles espacios o errores de escritura. Si no recuerdas la contraseña, solicita su recuperación. Por privacidad, un fallo de acceso no confirma si existe una cuenta con ese correo.")}</p><Link href="/forgot-password" className="mt-3 inline-block text-secondary underline">{t("Recuperar contraseña")}</Link></section></div>;
}
