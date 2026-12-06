export const metadata = {
  title: 'Aviso de privacidad | Pandora\'s',
  description: 'Cómo tratamos los datos personales en Pandora\'s y en los servicios de sus tenants.',
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section style={{ marginTop: 34 }}>
    <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 10 }}>{title}</h2>
    <div style={{ fontSize: 15, lineHeight: 1.65, color: 'rgba(20,33,15,0.8)' }}>{children}</div>
  </section>
);

export default function PrivacyPage() {
  return (
    <main
      style={{
        maxWidth: 760,
        margin: '0 auto',
        padding: '72px 24px 120px',
        fontFamily: "Georgia, 'Times New Roman', serif",
        color: '#14210F',
        background: '#EFE9DC',
        minHeight: '100vh',
      }}
    >
      <p style={{ fontSize: 12, letterSpacing: 4, textTransform: 'uppercase', color: 'rgba(20,33,15,0.5)' }}>
        Pandora&apos;s
      </p>
      <h1 style={{ fontSize: 38, lineHeight: 1.1, margin: '10px 0 8px' }}>Aviso de privacidad</h1>
      <p style={{ fontSize: 14, color: 'rgba(20,33,15,0.55)' }}>Última actualización: 6 de diciembre de 2026</p>

      <Section title="Quién es el responsable">
        <p>
          Pandora&apos;s («nosotros») es responsable del tratamiento de los datos personales que recibe a
          través de sus sitios, sus portales y sus canales de mensajería. Contacto para cualquier asunto
          de privacidad: <strong>privacidad@pandoras.finance</strong>.
        </p>
      </Section>

      <Section title="Qué datos recabamos">
        <ul style={{ paddingLeft: 20, margin: 0 }}>
          <li>Datos que nos das: nombre, correo, teléfono y el contenido de tus mensajes.</li>
          <li>Datos de tu interacción con nosotros: publicaciones que comentaste, mensajes directos, formularios.</li>
          <li>Datos de uso del portal: accesos, fechas y acciones dentro de tu cuenta.</li>
          <li>Datos técnicos: dirección IP, navegador y dispositivo, para seguridad y diagnóstico.</li>
        </ul>
      </Section>

      <Section title="Para qué los usamos">
        <ul style={{ paddingLeft: 20, margin: 0 }}>
          <li>Atender tu solicitud y darte seguimiento.</li>
          <li>Enviarte la información que pediste y, si lo aceptaste, correos de seguimiento.</li>
          <li>Operar tu cuenta y el portal del proyecto que te corresponde.</li>
          <li>Cumplir obligaciones legales, contables y de prevención de fraude.</li>
        </ul>
        <p style={{ marginTop: 10 }}>
          No usamos tus datos para venderte productos de terceros ni para elaborar perfiles publicitarios
          ajenos a la relación que tienes con nosotros.
        </p>
      </Section>

      <Section title="Base legal">
        <p>
          Tratamos tus datos con base en tu consentimiento, que otorgas al enviarnos un mensaje, comentar
          una publicación o registrarte en el portal. Puedes retirarlo en cualquier momento.
        </p>
      </Section>

      <Section title="Con quién los compartimos">
        <p>
          Sólo con proveedores que nos ayudan a operar, y únicamente para eso: alojamiento e
          infraestructura, envío de correo, mensajería, bases de datos y análisis. Actúan como
          encargados y no pueden usar tus datos para fines propios.
        </p>
        <p style={{ marginTop: 8 }}>
          No vendemos, rentamos ni transferimos tus datos a terceros con fines comerciales.
        </p>
      </Section>

      <Section title="Redes sociales y plataformas">
        <p>
          Cuando interactúas con nosotros en Instagram, X, Discord, WhatsApp o Telegram, esas plataformas
          tratan tus datos bajo sus propias políticas. Nosotros recibimos únicamente lo necesario para
          responderte: tu identificador público, el contenido de tu mensaje y, si lo compartes, tu correo
          o teléfono.
        </p>
        <p style={{ marginTop: 8 }}>
          En X publicamos contenido propio y consultamos las métricas de nuestras propias publicaciones.
          No extraemos datos de terceros, no revendemos información de X y no usamos sus datos para
          entrenar modelos.
        </p>
      </Section>

      <Section title="Cuánto tiempo los conservamos">
        <p>
          Mientras dure la relación y hasta por cinco años adicionales para atender obligaciones legales.
          Los datos de mensajería se conservan mientras sean necesarios para dar seguimiento a tu
          solicitud.
        </p>
      </Section>

      <Section title="Tus derechos">
        <p>
          Puedes solicitar acceso, rectificación, cancelación u oposición al tratamiento de tus datos, así
          como revocar tu consentimiento, escribiendo a <strong>privacidad@pandoras.finance</strong>.
          Responderemos en un plazo máximo de veinte días hábiles.
        </p>
        <p style={{ marginTop: 8 }}>
          Cada correo que enviamos incluye un enlace para darte de baja con un clic.
        </p>
      </Section>

      <Section title="Cookies">
        <p>
          Usamos cookies necesarias para mantener tu sesión y recordar tus preferencias. No usamos cookies
          de publicidad de terceros en el portal.
        </p>
      </Section>

      <Section title="Cambios">
        <p>
          Si modificamos este aviso, publicaremos la versión vigente en esta misma dirección y cambiaremos
          la fecha de actualización.
        </p>
      </Section>
    </main>
  );
}
