import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Aviso de Privacidad · Agora — By Pandora's",
  description: 'Aviso de Privacidad de Agora by Pandora’s y la app móvil Agora.',
};

const UPDATED = '1 de enero de 2027';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#050508] text-zinc-200">
      <header className="sticky top-0 z-20 border-b border-zinc-900/80 bg-[#050508]/90 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/marketplace" className="text-xs text-zinc-400 hover:text-white">
            ← Volver a Agora
          </Link>
          <span className="text-xs font-bold tracking-tight">
            Agora <span className="text-zinc-500 font-normal">— By Pandora&apos;s</span>
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Aviso de Privacidad
          </h1>
          <p className="text-xs text-zinc-500 mt-2">Última actualización: {UPDATED}</p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">1. Responsable</h2>
          <p>
            Agora — By Pandora&apos;s (la &ldquo;Plataforma&rdquo;) es operada por Pandora&apos;s. Para cualquier
            asunto de privacidad puedes escribir a{' '}
            <a className="text-emerald-300 hover:text-emerald-200" href="mailto:privacy@pandoras.finance">
              privacy@pandoras.finance
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">2. Datos que recopilamos</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong className="text-white">Identidad de acceso:</strong> correo electrónico o identificador
              de Apple/Google que usas para iniciar sesión mediante thirdweb. No recibimos ni almacenamos tu
              contraseña ni tu llave privada.
            </li>
            <li>
              <strong className="text-white">Wallet:</strong> dirección pública de tu wallet embebida,
              necesaria para vincularte al ledger PBOX. La wallet se recupera iniciando sesión con el mismo
              método en otro dispositivo.
            </li>
            <li>
              <strong className="text-white">Actividad PBOX:</strong> saldo, ganancias, reclamos, estado de
              transacciones y hashes de transacciones públicas en la red blockchain.
            </li>
            <li>
              <strong className="text-white">Notificaciones y dispositivo:</strong> token push (Expo/APNs),
              plataforma, versión de la app e identificador de sesión del dispositivo cuando activas
              notificaciones.
            </li>
            <li>
              <strong className="text-white">Lead consentido:</strong> si envías un formulario de contacto,
              recibimos nombre, correo, teléfono (opcional), mensaje y parámetros de atribución (UTM). Sólo se
              comparten con el tenant correspondiente cuando otorgas tu consentimiento.
            </li>
            <li>
              <strong className="text-white">Analítica anónima:</strong> eventos de vista/clic/lead del
              marketplace sin datos personales.
            </li>
            <li>
              <strong className="text-white">Preferencias locales:</strong> favoritos, Face ID/biometría y
              ajustes de la app se guardan en tu dispositivo, no en nuestros servidores.
            </li>
            <li>
              <strong className="text-white">Soporte:</strong> mensajes y datos que nos compartes al
              contactar a soporte.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">3. Finalidades y bases</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Crear y gestionar tu cuenta, wallet embebida, saldo y reclamos PBOX.</li>
            <li>Enviarte notificaciones push si las activas (puedes desactivarlas en Configuración).</li>
            <li>Atender solicitudes de información y compartir leads con el tenant sólo con tu consentimiento.</li>
            <li>Prevenir abuso, fraude y mantener la seguridad, auditoría e integridad del ledger.</li>
            <li>Cumplir obligaciones legales aplicables.</li>
          </ul>
          <p>
            PBOX es un token de utilidad y participación; no es una inversión, no promete rendimiento ni
            precio y no se redime por dinero fiat.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">4. Compartición con terceros</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Proveedores de servicio: thirdweb (autenticación y wallet embebida), Expo/EAS y Apple Push
              Notification service (notificaciones), Vercel/Neon/Railway (hosting y base de datos), servicios
              de correo y soporte.</li>
            <li>Tenants del marketplace: sólo los datos del formulario que envías con consentimiento
              explícito, para que su equipo te contacte.</li>
            <li>Autoridades o terceros cuando lo exija la ley o para proteger derechos y seguridad.</li>
          </ul>
          <p>
            No vendemos tus datos personales. La información escrita en una blockchain es pública e
            inmutable por diseño; no podemos borrar transacciones on-chain.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">5. Conservación y eliminación</h2>
          <p>
            Conservamos tus datos mientras tu cuenta esté activa. Puedes eliminar tu cuenta desde la app en
            Perfil → Cerrar sesión → Eliminar mi cuenta o escribiendo a privacy@pandoras.finance. Al eliminarla:
            anonimizamos tus datos personales, revocamos tus sesiones, borramos tokens push e identidades
            vinculadas, desvinculamos tu wallet del perfil y anonimizamos leads asociados. Conservamos
            registros contables, ledger/claims y auditoría con identificadores pseudónimos (dirección de
            wallet y hashes) por integridad y obligaciones legales.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">6. Tus derechos</h2>
          <p>
            Puedes solicitar acceso, rectificación, portabilidad, limitación, oposición o retiro de tu
            consentimiento escribiendo a privacy@pandoras.finance; verificaremos tu identidad antes de
            responder. También puedes presentar una reclamación ante la autoridad de protección de datos de
            tu jurisdicción.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">7. Seguridad</h2>
          <p>
            Usamos HTTPS, cookies de sesión HttpOnly y controles de acceso server-side. La llave privada de
            tu wallet embebida no se almacena en Agora; thirdweb gestiona su custodia con tu método de
            autenticación. Face ID/biometría protege la app y acciones sensibles en tu dispositivo.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">8. Menores, transferencias y cambios</h2>
          <p>
            Agora está dirigida a personas mayores de 18 años. Algunos proveedores pueden procesar datos
            fuera de tu país con salvaguardas contractuales. Podemos actualizar este aviso; publicaremos la
            fecha de última actualización y, si el cambio es material, lo notificaremos en la app.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">9. Contacto</h2>
          <p>
            Privacidad:{' '}
            <a className="text-emerald-300 hover:text-emerald-200" href="mailto:privacy@pandoras.finance">
              privacy@pandoras.finance
            </a>
            <br />
            Soporte:{' '}
            <a className="text-emerald-300 hover:text-emerald-200" href="mailto:soporte@pandoras.finance">
              soporte@pandoras.finance
            </a>
          </p>
        </section>

        <div className="pt-4 border-t border-zinc-900 text-xs text-zinc-500 flex gap-4">
          <Link href="/support" className="hover:text-emerald-300">Soporte</Link>
          <Link href="/marketplace" className="hover:text-emerald-300">Marketplace</Link>
        </div>
      </main>
    </div>
  );
}
