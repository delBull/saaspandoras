import type { JsonLdNode } from "@/lib/seo/structured-data";

/**
 * Renderiza uno o varios bloques JSON-LD.
 *
 * Se escapa `<` para que un tenant no pueda cerrar el `<script>` desde el
 * contenido de su descripción o título y meter marcado arbitrario en la página.
 * El componente es de servidor: el JSON se serializa antes de llegar al cliente.
 */
export function JsonLd({ data }: { data: JsonLdNode | readonly JsonLdNode[] }) {
  const blocks = Array.isArray(data) ? data : [data as JsonLdNode];
  return (
    <>
      {blocks.map((block, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(block).replace(/</g, "\\u003c"),
          }}
        />
      ))}
    </>
  );
}
