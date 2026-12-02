'use client';

/**
 * Previsualización de una pieza con el **tamaño real de cada red**.
 *
 * Una misma imagen no se ve igual en Instagram (4:5 en feed), Facebook (1.91:1),
 * X (16:9) o Discord (embed). El aprobador tiene que ver el recorte que verá la
 * audiencia, no la imagen “a su tamaño”.
 *
 * Es sólo presentación: no valida ni autoriza nada.
 */

export type PreviewPlatform = 'instagram' | 'facebook' | 'x' | 'discord' | string;

interface PostPreviewProps {
  platform?: PreviewPlatform;
  channel: string;
  text: string;
  imageUrls?: string[];
  imageUrl?: string;
  /** Nombre visible de la cuenta; si no se pasa, se usa el `channel`. */
  accountName?: string;
}

/** Proporción de pantalla por red (la que usa el feed). */
const ASPECT: Record<string, string> = {
  instagram: '4 / 5',
  facebook: '1.91 / 1',
  x: '16 / 9',
  discord: '16 / 9',
};

const LABEL: Record<string, string> = {
  instagram: 'Instagram · feed 4:5',
  facebook: 'Facebook · 1.91:1',
  x: 'X · 16:9',
  discord: 'Discord · embed 16:9',
};

export function PostPreview({
  platform,
  channel,
  text,
  imageUrls,
  imageUrl,
  accountName,
}: PostPreviewProps) {
  const key = String(platform || 'instagram').toLowerCase();
  const aspect = ASPECT[key] ?? '4 / 5';
  const media = (imageUrls && imageUrls.length > 0 ? imageUrls : imageUrl ? [imageUrl] : []).filter(Boolean);
  const handle = String(channel || '').replace(/^@/, '');

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          {LABEL[key] ?? key}
        </span>
        {media.length > 1 && (
          <span className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] font-mono text-zinc-400">
            carrusel · {media.length}
          </span>
        )}
      </div>

      {/* Cabecera tipo red social */}
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="h-7 w-7 rounded-full border border-white/10 bg-gradient-to-br from-[#C99960] to-[#0A151F]" />
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-white">{accountName || handle}</p>
          <p className="text-[9px] font-mono text-zinc-500">{key}</p>
        </div>
      </div>

      {/* Media con el recorte real de la red */}
      {media.length > 1 ? (
        <div className="flex snap-x snap-mandatory gap-1 overflow-x-auto px-1 pb-1">
          {media.map((url, index) => (
            <div
              key={url}
              className="relative shrink-0 snap-center overflow-hidden rounded-md border border-white/10"
              style={{ aspectRatio: aspect, width: '86%' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Slide ${index + 1}`} className="h-full w-full object-cover" loading="lazy" />
              <span className="absolute right-1 top-1 rounded bg-black/70 px-1 text-[9px] font-mono text-white">
                {index + 1}/{media.length}
              </span>
            </div>
          ))}
        </div>
      ) : media[0] ? (
        <div className="relative overflow-hidden" style={{ aspectRatio: aspect }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media[0]} alt="Pieza de la propuesta" className="h-full w-full object-cover" loading="lazy" />
        </div>
      ) : (
        <div
          className="flex items-center justify-center bg-white/[0.03] text-[10px] font-mono text-zinc-500"
          style={{ aspectRatio: aspect }}
        >
          sin media
        </div>
      )}

      {/* Caption con el recorte de líneas típico del feed */}
      <div className="px-3 py-2">
        <p className="line-clamp-6 whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-300">
          <span className="mr-1 font-semibold text-white">{handle}</span>
          {text}
        </p>
        <p className="mt-1 text-[9px] font-mono text-zinc-600">
          {text.length} caracteres {key === 'instagram' && text.length > 2200 ? '· excede 2200' : ''}
        </p>
      </div>
    </div>
  );
}
