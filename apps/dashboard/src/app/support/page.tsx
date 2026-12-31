import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Soporte · Agora — By Pandora's",
  description: 'Ayuda y contacto de soporte de Agora by Pandora’s.',
};

export default function SupportPage() {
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
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Soporte Agora</h1>
          <p className="text-sm text-zinc-400 mt-2">
            ¿Necesitas ayuda con tu cuenta, wallet, PBOX o una ficha del marketplace? Estamos aquí.
          </p>
        </div>

        <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-2">
          <h2 className="text-sm font-bold text-emerald-300">Contacto</h2>
          <p className="text-sm text-zinc-200">
            Escribe a{' '}
            <a className="text-emerald-300 hover:text-emerald-200 underline" href="mailto:soporte@pandoras.finance">
              soporte@pandoras.finance
            </a>{' '}
            desde el correo con el que creaste tu cuenta Agora. Incluye una descripción del problema y, si
            aplica, el identificador de tu reclamo PBOX o la wallet (nunca compartas llaves privadas ni
            códigos OTP).
          </p>
          <p className="text-xs text-zinc-400">
            No tenemos un SLA garantizado; respondemos en orden de recepción en días hábiles.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">Cuenta y acceso</h2>
          <p>
            Entra con correo (código OTP), Apple o Google. Si no recibes el código, revisa spam y vuelve a
            solicitarlo. Si perdiste acceso a tu correo/Apple/Google, primero recupera esa cuenta con tu
            proveedor; Agora no almacena contraseñas.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">Wallet y recuperación</h2>
          <p>
            Tu wallet está integrada a tu identidad Agora mediante thirdweb. Para recuperarla en otro
            dispositivo inicia sesión con el mismo método (correo, Apple o Google). Agora no almacena tu
            llave privada ni una frase semilla. Si activaste Face ID, puedes desactivarlo en Configuración.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">PBOX y reclamos</h2>
          <p>
            PBOX es un token de utilidad y participación: no es inversión, no promete rendimiento ni precio y
            no se redime por dinero fiat. Tus reclamos se procesan en segundo plano y se confirman sólo cuando
            la transacción on-chain es exitosa. Aplican topes diarios por wallet y el servicio puede pausarse
            para prevenir abuso o por mantenimiento.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">Marketplace y solicitudes de información</h2>
          <p>
            Las fichas publicadas pasan por curación humana. Al enviar un formulario de contacto autorizas al
            equipo del tenant a escribirte sobre esa solicitud. Si quieres dejar de recibir contacto, responde
            al correo del tenant o escríbenos.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">Eliminar tu cuenta</h2>
          <p>
            En la app: <strong className="text-white">Perfil → Cerrar sesión → Eliminar mi cuenta</strong>. Se borran
            tus datos personales, se revocan sesiones, se eliminan tokens push e identidades vinculadas y se
            anonimizan leads asociados. El ledger/auditoría PBOX se conserva anonimizado por integridad. Más
            detalle en el{' '}
            <Link href="/privacy" className="text-emerald-300 hover:text-emerald-200 underline">
              Aviso de Privacidad
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-bold text-white">Hermes (asistente IA)</h2>
          <p>
            Hermes responde con información pública curada del catálogo. Puede equivocarse y no ejecuta pagos
            ni acciones sensibles; cualquier acción se confirma en la app. No es asesoría financiera ni legal.
          </p>
        </section>

        <div className="pt-4 border-t border-zinc-900 text-xs text-zinc-500 flex gap-4">
          <Link href="/privacy" className="hover:text-emerald-300">Aviso de Privacidad</Link>
          <Link href="/marketplace" className="hover:text-emerald-300">Marketplace</Link>
        </div>
      </main>
    </div>
  );
}
