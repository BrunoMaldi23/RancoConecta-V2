import Link from "next/link";
import { WorkspaceFrame } from "@/components/workspace/WorkspaceUI";

const sections = [
  ["1. Servicio", "RancoConecta es un directorio digital de proveedores, comercios y oficios de la cuenca del Lago Ranco. La plataforma facilita la búsqueda y el contacto entre personas, empresas mandantes y proveedores independientes."],
  ["2. Cuentas y proveedores", "La persona usuaria debe entregar información veraz y mantenerla actualizada. Cada proveedor es responsable de su ficha, cobertura, precios referenciales, medios de contacto, capacidad de emitir factura y cumplimiento de sus obligaciones."],
  ["3. Cotizaciones y acuerdos", "Enviar una solicitud no garantiza que el proveedor la acepte ni crea por sí solo un contrato. La contratación, alcance, precio, plazos, garantías y pago se acuerdan directamente entre las partes."],
  ["4. Verificación y reseñas", "El sello de verificación representa una revisión de identidad o antecedentes según el proceso disponible. No certifica solvencia, calidad futura ni cumplimiento. Las reseñas deben referirse a experiencias reales y respetar la ley."],
  ["5. Membresías", "Los planes y sus valores se informan en las páginas de proveedores. Mientras la pasarela de pago esté pendiente, una solicitud de membresía queda en estado pendiente: no se realiza un cobro ni se activa el plan automáticamente."],
  ["6. Contenido y uso responsable", "No publiques información falsa, datos de terceras personas sin autorización, contenido ilícito ni material que infrinja derechos. RancoConecta puede ocultar contenido o suspender una ficha cuando exista una razón legítima y documentada."],
  ["7. Datos personales", "El uso de datos personales se describe en la Política de Privacidad. Puedes consultar tus datos, descargar una copia y solicitar la eliminación de tu cuenta desde el apartado Cuenta."],
  ["8. Cambios y contacto", "Estos términos podrán actualizarse cuando cambie la plataforma o la normativa. La versión publicada indicará su fecha. Las solicitudes relativas a una cuenta deben iniciarse desde el espacio de Cuenta de RancoConecta."],
];

export default function TermsPage() {
  return <WorkspaceFrame width="max-w-[960px]">
    <header className="border-b border-[#E2E8F0] pb-7"><p className="text-sm font-semibold text-[#15803D]">Información legal</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#0F172A] md:text-[40px]">Términos y condiciones</h1><p className="mt-3 text-sm text-[#64748B]">Versión publicada el 29 de noviembre de 2026</p><p className="mt-5 max-w-3xl text-sm leading-6 text-[#475569]">Estos términos describen el uso del directorio RancoConecta por usuarios, empresas y proveedores de la cuenca del Lago Ranco.</p></header>
    <div className="space-y-7">{sections.map(([title, text]) => <section key={title}><h2 className="text-lg font-semibold text-[#0F172A]">{title}</h2><p className="mt-2 text-sm leading-7 text-[#475569]">{text}</p></section>)}</div>
    <aside className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm leading-6 text-[#475569]">Consulta también la <Link href="/privacidad" className="font-semibold text-[#15803D] underline">Política de Privacidad</Link> y la información para <Link href="/empresas" className="font-semibold text-[#15803D] underline">empresas mandantes</Link>.</aside>
  </WorkspaceFrame>;
}
