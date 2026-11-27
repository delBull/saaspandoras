/**
 * 🎨 Plantillas de media (ADR-020 §2.3-bis)
 *
 * Funciones puras que devuelven el árbol de elementos para Satori (`next/og`).
 * El mismo árbol lo usan la ruta de render y el script de previsualización, así
 * lo que se revisa en local es exactamente lo que se publica.
 *
 * Identidad: se recibe el brand kit del tenant; nada de colores fijos por marca.
 */

export type TemplateId = 'cover' | 'statement' | 'levels' | 'cta';

export const TEMPLATE_IDS: TemplateId[] = ['cover', 'statement', 'levels', 'cta'];

export interface BrandKit {
  /** Nombre del tenant. La pieza NUNCA debe escribir una marca fija en código. */
  name?: string;
  /** Línea secundaria del pie (p. ej. "Riviera Nayarit"). Opcional. */
  tagline?: string | null;
  /** false = piezas sin marca (algunos tenants sólo quieren la media). */
  showWordmark?: boolean;
  background: string;
  gold: string;
  text: string;
  muted: string;
  logoUrl: string | null;
}

export interface TemplateProps {
  template: TemplateId;
  brand: BrandKit;
  lines: string[];
  goldLine?: number | null;
  kicker?: string | null;
  body?: string | null;
  imageUrl?: string | null;
  /** Fondo fotográfico con velo (statement/cta). */
  backgroundImage?: string | null;
  /** Cuatro imágenes para las tarjetas de `levels` (una por nivel). */
  cardImages?: string[] | null;
  phone?: string | null;
  /**
   * Pie de marca dentro de la composición. El portal (next/og) lo pinta en el
   * árbol; el renderizador local lo estampa aparte con sharp y pasa `false` para
   * no duplicarlo.
   */
  showFooter?: boolean;
  width: number;
  height: number;
}

const FONT_HEAD = 'Playfair';
// Satori (esta versión) falla con las sans que probamos (Inter, Roboto, DM Sans, Manrope):
// GSUB no soportado. Playfair sí renderiza estable en sus tres pesos, así que la
// identidad usa serif también en el cuerpo. Cambiar aquí cuando haya una sans compatible.
const FONT_BODY = 'Playfair';

export const LEVELS = ['Explorador', 'Residente', 'Embajador', 'Riviera Owner'];

function LogoRow({ brand }: { brand: BrandKit }) {
  return {
    type: 'div',
    props: {
      style: { display: 'flex', alignItems: 'center', gap: 18 },
      children: [
        ...(brand.logoUrl
          ? [
              {
                type: 'img',
                props: {
                  src: brand.logoUrl,
                  width: 64,
                  height: 64,
                  style: { objectFit: 'contain' as const },
                },
              },
            ]
          : []),
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column' as const, gap: 6 },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: 26, letterSpacing: 10, color: brand.text, fontFamily: FONT_BODY },
                  children: String(brand.name || '').toUpperCase(),
                },
              },
              {
                type: 'span',
                props: {
                  style: { fontSize: 13, letterSpacing: 6, color: brand.muted, fontFamily: FONT_BODY },
                  children: String(brand.tagline || '').toUpperCase() || ' ',
                },
              },
            ],
          },
        },
      ],
    },
  };
}

function Kicker({ text, brand }: { text: string; brand: BrandKit }) {
  return {
    type: 'div',
    props: {
      style: { display: 'flex', alignItems: 'center', gap: 16 },
      children: [
        { type: 'div', props: { style: { display: 'flex', width: 56, height: 2, background: brand.gold } } },
        {
          type: 'span',
          props: {
            // Sobre la foto el `muted` se perdía: el kicker usa el color de texto
            // atenuado por opacidad, que mantiene jerarquía pero se lee.
            style: { fontSize: 20, letterSpacing: 3, color: brand.text, opacity: 0.82, fontFamily: FONT_BODY },
            children: text,
          },
        },
      ],
    },
  };
}

/**
 * Ajuste del titular al ancho real. Satori no mide texto para nosotros y una
 * línea larga se salía del lienzo (se cortaba la última palabra). El tamaño baja
 * hasta que la línea más larga cabe; nunca sube del tamaño base de la plantilla.
 */
function fitTitleSize(lines: string[], maxWidth: number, base: number) {
  const longest = lines.reduce((max, line) => Math.max(max, String(line).length), 1);
  // 0.53em por carácter: ancho medio de Playfair Bold en mayúsculas y minúsculas.
  const estimated = maxWidth / (longest * 0.53);
  return Math.max(44, Math.min(base, Math.floor(estimated)));
}

function TitleLines({ props }: { props: TemplateProps }) {
  const base = props.template === 'cta' ? 84 : props.template === 'levels' ? 88 : 96;
  // El titular vive dentro del padding de la pieza (76 px por lado).
  const size = fitTitleSize(props.lines, props.width - 152, base);
  return {
    type: 'div',
    props: {
      style: { display: 'flex', flexDirection: 'column' as const },
      children: props.lines.map((line, index) => ({
        type: 'span',
        props: {
          style: {
            fontFamily: FONT_HEAD,
            fontWeight: 700,
            fontSize: size,
            lineHeight: 1.03,
            color: index === props.goldLine ? props.brand.gold : props.brand.text,
          },
          children: line,
        },
      })),
    },
  };
}

function LevelsRow({
  brand,
  images,
  maxWidth,
}: {
  brand: BrandKit;
  images?: string[] | null;
  /** Ancho útil de la pieza (lienzo menos padding). `100%` no sirve: yoga lo
   *  resuelve contra el lienzo y la fila se sale por la derecha. */
  maxWidth: number;
}) {
  const hasImages = Array.isArray(images) && images.some(Boolean);

  // Sin material por nivel, tarjetas altas y vacías no aportan: se muestran como
  // fichas compactas con el nombre. El contenido de cada nivel se cuenta en llamada.
  if (!hasImages) {
    return {
      type: 'div',
      props: {
        style: { display: 'flex', gap: 14, marginTop: 28, width: maxWidth },
        children: LEVELS.map((level, index) => ({
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column' as const,
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: 0,
              minWidth: 0,
              gap: 10,
              border: `1px solid ${brand.gold}88`,
              borderRadius: 14,
              padding: '20px 16px',
              background: 'rgba(12,26,38,0.72)',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: 15, letterSpacing: 2, color: brand.gold, fontFamily: FONT_BODY },
                  children: String(index + 1).padStart(2, '0'),
                },
              },
              {
                type: 'span',
                props: {
                  style: { fontSize: 21, color: brand.text, fontFamily: FONT_BODY, fontWeight: 600 },
                  children: level,
                },
              },
            ],
          },
        })),
      },
    };
  }

  return {
    type: 'div',
    props: {
      style: { display: 'flex', gap: 14, marginTop: 20, width: maxWidth },
      children: LEVELS.map((level, index) => {
        const image = images?.[index];
        return {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column' as const,
              justifyContent: 'flex-end',
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: 0,
              minWidth: 0,
              height: 340,
              border: `1px solid ${brand.gold}88`,
              borderRadius: 18,
              padding: 16,
              overflow: 'hidden' as const,
              position: 'relative' as const,
              background: '#0C1A26',
            },
            children: [
              ...(image
                ? [
                    {
                      type: 'img',
                      props: {
                        src: image,
                        width: '100%',
                        height: '100%',
                        style: {
                          position: 'absolute' as const,
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover' as const,
                        },
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          position: 'absolute' as const,
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          background:
                            'linear-gradient(180deg, rgba(10,21,31,0.15) 0%, rgba(10,21,31,0.55) 55%, rgba(10,21,31,0.95) 100%)',
                        },
                      },
                    },
                  ]
                : []),
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: 23,
                    color: brand.gold,
                    fontFamily: FONT_BODY,
                    fontWeight: 600,
                    position: 'relative' as const,
                  },
                  children: level,
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: 15,
                    color: '#D8E0E8',
                    fontFamily: FONT_BODY,
                    position: 'relative' as const,
                  },
                  children: 'Nivel de participación',
                },
              },
            ],
          },
        };
      }),
    },
  };
}

function CtaPill({ brand, phone }: { brand: BrandKit; phone: string }) {
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        marginTop: 22,
        border: `2px solid ${brand.gold}`,
        borderRadius: 999,
        padding: '18px 36px',
        width: 660,
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 48,
              height: 48,
              borderRadius: 999,
              border: `2px solid ${brand.gold}`,
              color: brand.gold,
              fontSize: 18,
              fontFamily: FONT_BODY,
              letterSpacing: 1,
            },
            children: 'WA',
          },
        },
        {
          type: 'span',
          props: {
            style: { fontSize: 40, color: brand.text, fontFamily: FONT_BODY, fontWeight: 600 },
            children: phone,
          },
        },
      ],
    },
  };
}

/** Árbol completo de la pieza. */
export function buildTemplateElement(props: TemplateProps) {
  const { brand, template, width, height } = props;
  const hasImage = template === 'cover' && props.imageUrl;
  // `statement` y `cta` aceptan foto de fondo con un velo fuerte: sin imagen se
  // ven planas y pierden la calidad del resto.
  const hasBg = template !== 'cover' && props.backgroundImage;

  const stack: any[] = [];

  if (hasBg) {
    stack.push({
      type: 'img',
      props: {
        src: props.backgroundImage,
        width,
        height,
        style: { position: 'absolute' as const, top: 0, left: 0, width, height, objectFit: 'cover' as const },
      },
    });
    stack.push({
      type: 'div',
      props: {
        style: {
          position: 'absolute' as const,
          top: 0,
          left: 0,
          width,
          height,
          // Velo en diagonal con caída al centro: ilumina la foto en la zona del
          // titular y oscurece donde va el texto. Un velo uniforme la deja mate.
          background:
            'linear-gradient(155deg, rgba(10,21,31,0.88) 0%, rgba(10,21,31,0.62) 45%, rgba(10,21,31,0.94) 100%)',
        },
      },
    });
  }

  if (hasImage) {
    stack.push({
      type: 'img',
      props: {
        src: props.imageUrl,
        width,
        height,
        style: { position: 'absolute' as const, top: 0, left: 0, width, height, objectFit: 'cover' as const },
      },
    });
    stack.push({
      type: 'div',
      props: {
        style: {
          position: 'absolute' as const,
          top: 0,
          left: 0,
          width,
          height,
          background:
            'linear-gradient(180deg, rgba(10,21,31,0.94) 0%, rgba(10,21,31,0.55) 42%, rgba(10,21,31,0.96) 100%)',
        },
      },
    });
  }

  // Pie de marca como capa propia: dentro del flujo se perdía al cambiar formato.
  stack.push({
    type: 'div',
    props: {
      style: {
        position: 'absolute' as const,
        left: 76,
        bottom: 64,
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'rgba(8,16,24,0.55)',
        borderRadius: 10,
        padding: '16px 22px',
        zIndex: 30,
      },
      children: [LogoRow({ brand })],
    },
  });

  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column' as const,
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 76,
        background: brand.background,
        fontFamily: FONT_BODY,
        position: 'relative' as const,
      },
      children: [
        ...stack,
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column' as const,
              gap: 26,
              position: 'relative' as const,
              // En las piezas sin foto el contenido se centra: si no, queda un
              // hueco muerto enorme entre el titular y la firma.
              ...(template === 'cover' ? {} : { flex: 1, justifyContent: 'center' as const }),
            },
            children: [
              ...(props.kicker ? [Kicker({ text: props.kicker, brand })] : []),
              TitleLines({ props }),
              ...(props.body
                ? [
                    {
                      type: 'span',
                      props: {
                        style: {
                          fontSize: 28,
                          lineHeight: 1.5,
                          color: '#E9EEF3',
                          maxWidth: 780,
                          fontFamily: FONT_BODY,
                        },
                        children: props.body,
                      },
                    },
                  ]
                : []),
              ...(template === 'levels'
                ? [LevelsRow({ brand, images: props.cardImages, maxWidth: props.width - 152 })]
                : []),
              ...(template === 'cta' ? [CtaPill({ brand, phone: props.phone || '+1 833 652-9213' })] : []),
            ],
          },
        },
        ...(props.showFooter === false || brand.showWordmark === false
          ? []
          : [
              {
                type: 'div',
                props: {
                  style: { display: 'flex', alignItems: 'center', position: 'relative' as const },
                  children: [LogoRow({ brand })],
                },
              },
            ]),
      ],
    },
  };
}

/**
 * Marca del tenant como pieza independiente.
 *
 * Se renderiza en su propio lienzo transparente y se **estampa** sobre la pieza
 * final: dentro de la composición principal, satori no pintaba la capa del pie y
 * el logo se perdía. Sin fondo propio: la marca va directo sobre la foto, como en
 * el arte de referencia (un plato oscuro se veía como una caja pegada).
 *
 * `showWordmark === false` → no hay marca (tenants que sólo quieren la media).
 */
export function buildBrandPlate(props: { brand: BrandKit }) {
  if (props.brand.showWordmark === false) return null;

  return {
    type: 'div',
    props: {
      style: { display: 'flex', alignItems: 'center', fontFamily: FONT_BODY },
      children: [LogoRow({ brand: props.brand })],
    },
  };
}
