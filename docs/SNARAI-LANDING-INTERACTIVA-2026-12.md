# S'Narai — Landing interactiva «Descubre el punto de partida»

**Fecha:** 2026-12-19
**Estado:** implementado en local en `/fundador` y `/fundador/expediente`; sin deploy.
**Referencias visuales:** dos screen recordings de sitios inmobiliarios con mapas/render interactivos (selección de zonas, estados y descubrimiento al hacer scroll). No se copió el diseño; se adoptó el lenguaje de **descubrimiento por zonas + scroll narrativo + feedback inmediato**.

---

## 1. Concepto

La etapa fundadora se comunica como **puerta de entrada**, no como promesa de rendimiento:

- El visitante recorre el **render oficial** del proyecto en movimiento.
- Cuatro hotspots (`Terraza`, `Niveles`, `Operación`, `Acceso`) abren capas de lo que ya existe: expediente, etapa fundadora, operación y estado.
- Una barra de etapas deja claro el orden:
  1. **Fundadora** — activa, punto de partida.
  2. **Estratégica** — después de la etapa fundadora.
  3. **Pública** — más adelante.
- El scroll activa cada capa (scrollytelling); hacer clic en un hotspot lleva a su paso.
- El CTA mantiene el embudo: «Ver qué puedes revisar» → `/fundador/expediente` y «Continuar al checkout de etapa fundadora».
- Límite explícito en pantalla: «Recorrido conceptual sobre el render oficial. No es una selección de unidad ni una disponibilidad de inventario».

No se prometen rendimientos, plusvalía, disponibilidad ni número de unidades. La ventaja de la etapa fundadora se comunica como **revisar antes y decidir primero**, no como retorno garantizado.

---

## 2. Implementación

| Pieza | Dónde | Función |
|---|---|---|
| Video del render | `apps/web/public/videos/founder-stage-explorer.mp4` | 1080×1350, 5 s, loop suave; render oficial con zoom, retícula, barrido dorado y grano (Remotion) |
| Composición Remotion | `snarai-studio/src/scenes/founder-explorer.tsx` + `Founder-Explorer` en `src/Root.tsx` | Genera el video base |
| Componente Next.js | `apps/web/src/components/founder/FounderStageExplorer.tsx` | Hotspots, scroll narrativo, etapas, CTA, variantes `fundador` / `expediente` |
| Integración | `apps/web/src/app/[locale]/fundador/page.tsx` y `.../fundador/expediente/page.tsx` | Sección `#descubre`; enlace «Descubre el punto de partida ↓» en el hero de `/fundador` |
| Animación de UI | Framer Motion (`FounderReveal`) + IntersectionObserver | Revelado y activación por scroll |

### Comportamiento

- Desktop: render sticky a la izquierda + pasos narrativos a la derecha; hotspots clicables.
- Mobile: render arriba y pasos apilados; hotspots siguen siendo clicables.
- Accesibilidad: botones con `aria-label` / `aria-pressed`, foco visible, texto alternativo en video/poster.
- `prefers-reduced-motion`: las animaciones CSS del sistema se desactivan.

---

## 3. Reutilización propuesta

1. **`/fundador`** — implementado como sección de descubrimiento.
2. **`/fundador/expediente`** — implementado en variante `expediente` (CTA volver a fundador + checkout).
3. **Home / cover** — usar una variante compacta del explorador en el hero (16:9 o 4:5) como «empieza por aquí»; enlaza a `/fundador#descubre` en vez de duplicar la experiencia completa.
4. **Landing alternativa de CTA** — si la prueba A/B muestra mejor retención, crear `/fundador/descubre` con el explorador a pantalla completa y el checkout al final del recorrido.
5. **Otras secciones** — el mismo patrón (render oficial + hotspots + rail de etapas) sirve para `/institutional` o para el portal, siempre con copy aprobado y sin inventar disponibilidad.

---

## 4. Verificación

- `bun x tsc --noEmit --pretty false` en `Narai/apps/web`: exit 0.
- `bun run build` en Narai: exitoso (19.7 s).
- Capturas locales con Chrome headless: hero, sección `#descubre` y estado activo al hacer clic en `Operación`.
- Video: 1080×1350, 30 fps, 5.0 s, ~3.2 MB.
- Sin términos prohibidos en los archivos nuevos.

**NO VERIFIED:** deploy y prueba en producción; no ejecutados en este turno.
