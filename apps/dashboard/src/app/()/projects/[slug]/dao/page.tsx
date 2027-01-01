import { redirect } from "next/navigation";

/**
 * Ruta legacy del DAO: se conserva como alias de compatibilidad y redirige
 * a la vista canónica de Agora (/marketplace/daos/[slug]) con el tema nuevo.
 */
export default async function DAOPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/marketplace/daos/${encodeURIComponent(String(slug || "").toLowerCase())}`);
}
