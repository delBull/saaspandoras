import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Universal link / deep link de la app nativa: `https://app.pandoras.finance/listing/<slug>`
 * redirige a la ficha pública web del marketplace. En nativo, associated domains /
 * intent filters abren la app directamente.
 */
export default async function ListingDeepLinkRedirect({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const search = searchParams ? await searchParams : {};
  const safeSlug = String(slug ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(safeSlug)) redirect('/marketplace');
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) qs.set(key, first);
  }
  const query = qs.toString();
  redirect(`/marketplace/${safeSlug}${query ? `?${query}` : ''}`);
}
