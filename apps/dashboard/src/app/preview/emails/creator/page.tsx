import { render } from '@react-email/components';
import PandorasCreatorEmail from '@/emails/creator-email';

// Esta página es solo para desarrollo - permite preview del email de bienvenida
export default async function CreatorEmailPreviewPage() {
  // Render the email to HTML
  const html = await render(
    PandorasCreatorEmail({
      email: 'usuario@ejemplo.com',
      name: 'Juan García',
      source: 'pandoras',
    })
  );

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            📧 Welcome Email Preview
          </h1>
          <p className="text-gray-600">
            Preview del template de email de bienvenida (`/api/newsletter-subscribe`)
          </p>
        </header>

        <div className="bg-white rounded-lg shadow-lg">
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="text-xl font-semibold text-gray-800">
              📧 Pandora&apos;s Welcome Template
            </h2>
            <p className="text-sm text-gray-600">
              Asunto: &quot;Gracias por registrarte en Pandora&apos;s&quot;
            </p>
          </div>

          <div className="p-0">
            {/* Email preview iframe */}
            <iframe
              srcDoc={html}
              className="w-full h-[800px] border-0 rounded-b-lg"
              title="Email Preview"
            />
          </div>
        </div>

        <div className="mt-8 bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            📊 Información del Template
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="font-medium text-gray-700">📧 Asunto</h3>
              <p className="text-sm text-gray-600">&quot;Gracias por registrarte en Pandora&apos;s&quot;</p>
            </div>
            <div>
              <h3 className="font-medium text-gray-700">🎯 Propósito</h3>
              <p className="text-sm text-gray-600">Confirmar el registro y dirigir al nuevo camino vigente</p>
            </div>
            <div>
              <h3 className="font-medium text-gray-700">📱 Elementos CTA</h3>
              <p className="text-sm text-gray-600">Enlaces a /v3, /es/redes y WhatsApp</p>
            </div>
            <div>
              <h3 className="font-medium text-gray-700">🎨 Diseño</h3>
              <p className="text-sm text-gray-600">Responsive, copy sobrio, enlaces legales vigentes</p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <a
            href="https://pandoras.finance/es/redes"
            className="text-center inline-flex items-center justify-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            🧭 Ver /es/redes
          </a>
          <a
            href="https://pandoras.finance/v3"
            className="text-center inline-flex items-center justify-center px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
          >
            🌐 Ver /v3
          </a>
        </div>
      </div>
    </div>
  );
}
