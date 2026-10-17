import Link from "next/link";
import { PublicPage } from "@/components/sections/public-page";
export const metadata = { title: "Sobre JobPilot AI" };
export default function AboutPage() {
  return <PublicPage title="Tu búsqueda de empleo, organizada">
    <p>JobPilot AI reúne tu experiencia profesional, tus documentos y el seguimiento de oportunidades en un espacio personal. Es un proyecto de Vidal Reñao Lopelo.</p>
    <section><h2>Qué puedes hacer</h2><ul>
      <li>Organizar tu experiencia, formación, competencias y perfiles profesionales.</li>
      <li>Consultar ofertas y comparar las competencias de tu perfil con sus requisitos.</li>
      <li>Preparar CV y documentos de candidatura a partir de los datos que aportas.</li>
      <li>Seguir candidaturas, notas y próximas acciones.</li>
    </ul></section>
    <section><h2>Tú decides qué compartir</h2><p>Los perfiles y documentos requieren iniciar sesión. Las integraciones de correo y las notificaciones son opcionales. El acceso con Google utiliza tu identidad básica; no solicita leer Gmail ni Google Drive.</p></section>
    <section><h2>Una herramienta de apoyo</h2><p>Revisa los documentos antes de utilizarlos y confirma cada oferta en la web del empleador. Las coincidencias orientan tu búsqueda; no garantizan una entrevista ni una contratación. JobPilot está en desarrollo y algunas funciones pueden cambiar.</p></section>
    <p><Link href="/login">Entrar en JobPilot</Link> · <Link href="/privacy">Cómo se tratan tus datos</Link> · <Link href="/terms">Condiciones de uso</Link></p>
  </PublicPage>;
}
