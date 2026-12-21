import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';

interface PandorasWelcomeEmailProps {
  email: string;
  name?: string;
  source?: string;
  whatsappLink?: string;
}

// Valores por defecto
const DEFAULT_WHATSAPP_MESSAGE = encodeURIComponent("Hola, me registré en Pandora's y quiero más información");
const DEFAULT_WHATSAPP_LINK = `https://wa.me/5213221374392?text=${DEFAULT_WHATSAPP_MESSAGE}`;

const SITE_URL = 'https://pandoras.finance';
const REDES_URL = `${SITE_URL}/es/redes`;
const V3_URL = `${SITE_URL}/v3`;
const PRIVACY_URL = `${SITE_URL}/es/privacy`;
const TERMS_URL = `${SITE_URL}/es/terms`;

export default function PandorasWelcomeEmail({
  email,
  name = 'Hola',
  source = 'pandoras',
  whatsappLink = DEFAULT_WHATSAPP_LINK,
}: PandorasWelcomeEmailProps) {
  const previewText = "Tu registro en Pandora's";
  return (
    <Html>
      <Tailwind>
        <Head />
        <Preview>{previewText}</Preview>
        <Body className="bg-white font-sans">
          <Container className="mx-auto w-full max-w-[600px] p-0">

            {/* HEADER */}
            <Section className="p-8 text-center">
              <Text className="mx-0 mt-4 mb-6 p-0 text-center font-normal text-2xl">
                <span className="font-bold tracking-tighter">Pandora&apos;s Finance</span>
              </Text>
              <Text className="font-normal text-sm uppercase tracking-wider text-gray-600">
                Infraestructura para lo que viene
              </Text>

              <Heading className="my-4 font-medium text-4xl leading-tight text-gray-900">
                Gracias por registrarte
              </Heading>

              <Text className="mb-6 text-lg leading-8 text-gray-700">
                {name}, ya estás en la lista de Pandora&apos;s.
              </Text>

              <Link
                href={V3_URL}
                className="inline-flex items-center rounded-full bg-blue-600 px-12 py-4 text-center font-bold text-sm text-white no-underline hover:bg-blue-700"
              >
                Conocer Pandora&apos;s
              </Link>
            </Section>

            {/* MAIN CONTENT */}
            <Section className="my-6 rounded-2xl bg-gray-50 p-8">
              <Heading className="m-0 mb-4 text-left text-2xl font-medium text-gray-900">
                Conectamos, estructuramos y operamos
              </Heading>

              <Text className="mb-6 text-base leading-6 text-gray-700">
                Pandora&apos;s convierte operaciones complejas en sistemas conectados, verificables y gobernables:
                inteligencia y agentes gobernados, infraestructura comercial y activos reales.
              </Text>

              <Section className="mb-4 rounded-lg border-l-4 border-blue-500 bg-white p-6 shadow-sm">
                <Heading className="mb-2 text-lg font-bold text-blue-900">
                  Conoce el enfoque completo
                </Heading>
                <Text className="mb-0 text-sm leading-6 text-gray-700">
                  Revisa qué construimos y cómo se conecta cada capacidad en{' '}
                  <Link href={V3_URL} className="font-medium text-blue-600 underline">
                    pandoras.finance/v3
                  </Link>.
                </Text>
              </Section>

              <Section className="mb-4 rounded-lg border-l-4 border-emerald-500 bg-white p-6 shadow-sm">
                <Heading className="mb-2 text-lg font-bold text-emerald-900">
                  ¿Tienes un proyecto o un activo real?
                </Heading>
                <Text className="mb-0 text-sm leading-6 text-gray-700">
                  Desde{' '}
                  <Link href={REDES_URL} className="font-medium text-emerald-700 underline">
                    pandoras.finance/es/redes
                  </Link>{' '}
                  puedes contarnos qué proceso quieres ordenar o solicitar acceso para participar.
                </Text>
              </Section>

              <Section className="rounded-lg border-l-4 border-purple-500 bg-white p-6 shadow-sm">
                <Heading className="mb-2 text-lg font-bold text-purple-900">
                  Seguimiento con consentimiento
                </Heading>
                <Text className="mb-0 text-sm leading-6 text-gray-700">
                  Si nos diste tu correo, te escribiremos sólo sobre lo que pediste y podrás darte de baja en
                  cualquier momento.
                </Text>
              </Section>
            </Section>

            {/* CTA */}
            <Section className="my-6 rounded-2xl bg-slate-800 p-8 text-center text-white">
              <Heading className="m-0 mb-4 text-2xl font-medium text-white">
                ¿Hablamos?
              </Heading>
              <Text className="mb-6 text-base leading-6 text-gray-300">
                Si ya tienes claro el proceso que quieres ordenar, cuéntanoslo. Sin compromiso.
              </Text>

              <Link
                href={whatsappLink}
                className="inline-flex items-center rounded-full bg-green-600 px-8 py-4 text-center font-bold text-sm text-white no-underline hover:bg-green-700"
              >
                Escribir por WhatsApp
              </Link>
            </Section>

            {/* FOOTER */}
            <Section className="bg-zinc-50 pb-6 pt-8 text-center">
              <Hr className="my-6" />
              <Text className="text-sm text-zinc-600">
                © {new Date().getFullYear()} Pandora&apos;s Finance. Infraestructura para lo que viene.
              </Text>
              <Text className="mt-2 text-xs text-zinc-400">
                Recibes este correo porque te registraste en {source} ({email}).
              </Text>
              <Row className="mt-4">
                <Column className="text-center">
                  <Link href={PRIVACY_URL} className="px-3 text-xs text-zinc-500 underline">
                    Aviso de privacidad
                  </Link>
                  <Link href={TERMS_URL} className="px-3 text-xs text-zinc-500 underline">
                    Términos
                  </Link>
                </Column>
              </Row>
            </Section>

          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

PandorasWelcomeEmail.PreviewProps = {
  email: 'usuario@ejemplo.com',
  name: 'Hola',
  source: 'pandoras',
};
