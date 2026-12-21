import Link from 'next/link';

export const metadata = {
  title: "Eliminación de Datos — Pandora's",
  description:
    "Instrucciones para solicitar la eliminación de los datos que Pandora's recibe a través de Meta, Instagram y sus demás canales.",
};

export default function DataDeletionPage() {
  return (
    <main className="min-h-screen bg-black text-white px-6 py-24">
      <div className="max-w-3xl mx-auto">
        <Link href="/v3" className="text-[8px] tracking-[0.5em] text-zinc-700 hover:text-zinc-400 uppercase transition-colors">
          ← Volver
        </Link>

        <div className="mt-12 mb-16">
          <p className="text-[9px] tracking-[0.7em] text-zinc-600 uppercase mb-4">Legal</p>
          <h1 className="text-4xl font-thin tracking-wide">Eliminación de Datos</h1>
          <p className="text-zinc-700 text-xs mt-3 tracking-wider">Última actualización: diciembre 2026</p>
        </div>

        <div className="space-y-12 text-zinc-400 text-sm leading-loose font-light">
          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">1. Qué datos recibimos</h2>
            <p>Cuando interactúas con nuestras cuentas de Instagram, Facebook, WhatsApp u otros canales de Meta, recibimos únicamente lo necesario para atenderte: tu identificador público de usuario, tu nombre de usuario visible, el contenido del comentario o mensaje que nos envías y, si lo compartes, tu correo electrónico o teléfono. También podemos registrar la pieza o campaña de origen para saber de dónde vino la conversación.</p>
          </section>

          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">2. Cómo solicitar la eliminación</h2>
            <p>Puedes pedir en cualquier momento que eliminemos los datos personales asociados a tu interacción con nosotros. Hay dos formas:</p>
            <ul className="mt-3 space-y-2 list-none pl-4">
              <li>— <strong className="text-zinc-300">Por correo:</strong> escribe a <a href="mailto:privacy@pandoras.finance?subject=Eliminaci%C3%B3n%20de%20datos" className="text-zinc-300 hover:text-white transition-colors underline">privacy@pandoras.finance</a> con el asunto «Eliminación de datos» e indica el usuario de Instagram o Facebook desde el que nos escribiste, o el correo o teléfono que compartiste. No necesitas enviarnos contraseñas ni accesos.</li>
              <li>— <strong className="text-zinc-300">Desde Meta:</strong> en la app de Instagram o Facebook entra a Configuración → Aplicaciones y sitios web (o Apps) y retira la aplicación de Pandora&apos;s. Eso corta el acceso de la app; si además quieres que borremos lo que ya recibimos, envíanos el correo indicado arriba.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">3. Qué eliminamos</h2>
            <p>Eliminamos los datos personales que conservemos de esa interacción: identificador y usuario de la conversación, contenido asociado, correo o teléfono si lo compartiste y registros de atribución vinculados a ellos. Dejamos de enviarte comunicaciones relacionadas.</p>
          </section>

          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">4. Qué puede conservarse</h2>
            <p>Podemos conservar únicamente lo que exija una obligación legal, regulatoria o de defensa de derechos durante el tiempo que esa obligación marque. Ciertos registros en una blockchain pública son inherentemente públicos e inmutables y no pueden borrarse desde nuestros sistemas; no solicitamos ni almacenamos claves privadas.</p>
          </section>

          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">5. Confirmación</h2>
            <p>Responderemos al correo registrado confirmando que la solicitud fue atendida y qué datos se eliminaron, conforme a los plazos de la legislación aplicable. Si necesitamos verificar que la solicitud es tuya, te lo pediremos por el mismo medio sin solicitar contraseñas.</p>
          </section>

          <section>
            <h2 className="text-white text-base font-light tracking-[0.2em] uppercase mb-4">6. Más información</h2>
            <p>El tratamiento general de datos se describe en nuestra <Link href="/v2/legal/privacy" className="text-zinc-300 hover:text-white transition-colors underline">Política de Privacidad</Link>. Para consultas sobre privacidad: <a href="mailto:privacy@pandoras.finance" className="text-zinc-300 hover:text-white transition-colors underline">privacy@pandoras.finance</a>.</p>
          </section>
        </div>

        <div className="mt-16 pt-8 border-t border-zinc-900 flex flex-wrap gap-x-8 gap-y-2">
          <Link href="/v2/legal/privacy" className="text-[8px] tracking-[0.4em] text-zinc-600 hover:text-zinc-400 uppercase transition-colors">
            Política de Privacidad
          </Link>
          <Link href="/v2/legal/terms" className="text-[8px] tracking-[0.4em] text-zinc-600 hover:text-zinc-400 uppercase transition-colors">
            Términos y Condiciones
          </Link>
        </div>
      </div>
    </main>
  );
}
