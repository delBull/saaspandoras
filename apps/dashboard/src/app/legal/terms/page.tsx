export const metadata = {
  title: 'Términos de servicio | Pandora\'s',
  description: 'Condiciones de uso de los servicios y portales de Pandora\'s.',
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section style={{ marginTop: 34 }}>
    <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 10 }}>{title}</h2>
    <div style={{ fontSize: 15, lineHeight: 1.65, color: 'rgba(20,33,15,0.8)' }}>{children}</div>
  </section>
);

export default function TermsPage() {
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
      <h1 style={{ fontSize: 38, lineHeight: 1.1, margin: '10px 0 8px' }}>Términos de servicio</h1>
      <p style={{ fontSize: 14, color: 'rgba(20,33,15,0.55)' }}>Última actualización: 6 de diciembre de 2026</p>

      <Section title="Qué ofrecemos">
        <p>
          Pandora&apos;s opera portales y herramientas para proyectos inmobiliarios y de crecimiento: alta
          de clientes, calendarios de contenido, seguimiento de prospectos y acceso a documentación. Cada
          proyecto puede tener condiciones propias, que se entregan por separado antes de firmar.
        </p>
      </Section>

      <Section title="Tu cuenta">
        <p>
          Eres responsable de la veracidad de los datos que registras y del uso de tus credenciales. No
          compartas tu acceso. Si detectas un uso no autorizado, avísanos de inmediato.
        </p>
      </Section>

      <Section title="Uso aceptable">
        <ul style={{ paddingLeft: 20, margin: 0 }}>
          <li>No intentes acceder a información de otros clientes o proyectos.</li>
          <li>No uses los servicios para enviar contenido ilícito, engañoso o spam.</li>
          <li>No extraigas datos de forma automatizada sin autorización por escrito.</li>
          <li>No interfieras con la operación del servicio ni con la de otros usuarios.</li>
        </ul>
      </Section>

      <Section title="Contenido y propiedad">
        <p>
          El contenido que publicamos —textos, imágenes, videos y documentos— es nuestro o se usa con
          autorización. No puede reproducirse con fines comerciales sin permiso escrito. Los datos que tú
          aportas siguen siendo tuyos.
        </p>
      </Section>

      <Section title="Servicios de terceros">
        <p>
          Usamos infraestructura y plataformas de terceros para operar: alojamiento, bases de datos, envío
          de correo, mensajería y redes sociales. Una interrupción de esos proveedores puede afectar el
          servicio; hacemos lo posible por avisar y restablecer.
        </p>
      </Section>

      <Section title="Límites de responsabilidad">
        <p>
          La información del portal es operativa y de seguimiento. No constituye asesoría legal, fiscal ni
          financiera. Cualquier decisión de inversión debe tomarse con la documentación a la vista y, si lo
          consideras, con asesoría independiente.
        </p>
      </Section>

      <Section title="Cambios y terminación">
        <p>
          Podemos actualizar estos términos; la versión vigente estará siempre en esta dirección. Puedes
          dejar de usar el servicio en cualquier momento, y nosotros podemos suspender cuentas que
          incumplan estas condiciones.
        </p>
      </Section>

      <Section title="Ley aplicable">
        <p>
          Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Para cualquier
          controversia, las partes se someten a los tribunales competentes del estado de Nayarit.
        </p>
      </Section>

      <Section title="Contacto">
        <p>
          Dudas sobre estos términos: <strong>legal@pandoras.finance</strong>.
        </p>
      </Section>
    </main>
  );
}
