import { permanentRedirect } from "next/navigation";

/**
 * La landing vieja de "Revenue Closer" quedó absorbida por la vertical de
 * Hermes en `/[lang]/hermes`. Se redirige de forma permanente para no dejar
 * dos discursos comerciales con precios y promesas distintas.
 */
export default async function RevenueCloserRedirectPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const supported = ["es", "en", "zh", "ko", "ja"];
  const locale = supported.includes(lang) ? lang : "es";
  permanentRedirect(`/${locale}/hermes`);
}
