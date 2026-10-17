import Link from "next/link";
import { PublicPage } from "@/components/sections/public-page";
export const metadata = { title: "Condiciones de uso | JobPilot AI" };
export default function TermsPage() {
  return <PublicPage title="Condiciones de uso">
    <p>Última actualización: 17 de octubre de 2026. Estas condiciones describen el servicio en desarrollo.</p>
    <section><h2>El servicio</h2><p>JobPilot AI, proyecto de Vidal Reñao Lopelo, ayuda a organizar información profesional, documentos, ofertas y candidaturas. El servicio está en desarrollo. Contacto: <a href="mailto:vidalrenao.lab@outlook.com">vidalrenao.lab@outlook.com</a>.</p></section>
    <section><h2>Tu cuenta y tus datos</h2><p>Utiliza una cuenta propia y protege tus accesos. Aporta información veraz y contenido que tengas derecho a utilizar. No accedas a cuentas ajenas, no cargues material ilícito ni intentes eludir los controles de seguridad. Conservas los derechos sobre el contenido que aportas; su tratamiento para prestar el servicio se describe en la <Link href="/privacy">información de privacidad</Link>.</p></section>
    <section><h2>Revisión de candidaturas y ofertas</h2><p>Comprueba fechas, experiencia, traducciones y afirmaciones antes de utilizar un documento. Las ofertas pueden cambiar o dejar de estar disponibles. Un enlace comprobado en un momento anterior no garantiza que una vacante siga abierta. JobPilot no garantiza entrevistas, empleo ni resultados de selección y no sustituye la evaluación del empleador.</p></section>
    <section><h2>Servicios de terceros</h2><p>Google, GitHub, Microsoft y las webs de empleo aplican sus propias condiciones. Activar una integración es opcional. No compartas contraseñas con JobPilot ni concedas permisos que no quieras utilizar. El acceso con Google es para identificar tu cuenta y no requiere acceso a Gmail o Drive.</p></section>
    <section><h2>Disponibilidad y cambios</h2><p>Las funciones pueden cambiar y puede haber interrupciones o errores. Mantén una copia de los documentos importantes. Los cambios sustanciales en estas condiciones deben comunicarse antes de aplicarse. Estas condiciones no limitan los derechos obligatorios que te correspondan.</p></section>
    <section><h2>Dejar de utilizar JobPilot</h2><p>Puedes dejar de usar el servicio y revocar las integraciones. Para solicitar la eliminación de tus datos, escribe al contacto indicado. Cerrar sesión o revocar Google no elimina automáticamente los datos almacenados; consulta el procedimiento y los límites actuales en la información de privacidad.</p></section>
  </PublicPage>;
}
