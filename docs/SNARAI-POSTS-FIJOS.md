# Posts fijos y carruseles: estrategia, lo que ya está hecho y lo que espera material

Cierre al 4 dic 2026. Referencias estudiadas: el cierre de carrusel de Casa
Libertad, el anuncio aéreo de AGAR con pines de anclas y la foto de La Lancha
con logo.

---

## 1. Qué hacen bien las referencias

| Referencia | Rol dentro del carrusel | Lección |
|---|---|---|
| Casa Libertad (10/10) | Cierre | Mitad foto, mitad panel crema. Tres voces tipográficas: versalitas, serif, itálica dorada. Botón negro. Pie legal |
| AGAR (1/10) | Mapa de anclas | Cuatro pines con icono y nombre de lugares conocidos. La ubicación se vende por referencia, no por coordenadas |
| AGAR (6/10) | Contexto | Un solo dato por slide con pin propio y contador visible |
| La Lancha (3/10) | Respiro | Foto sola, enmarcada, logo centrado, cero texto |

El arco completo: **gancho → contexto → respiro → detalle → prueba → cierre.**

## 2. Tres carriles

```text
A · Foto real      material del lugar (pendiente: lo grabas tú)
B · Render propio  material del desarrollador
C · Gráfico puro   papel, sello, niveles, calendario (sin fotos)
```

Los tres comparten retícula, tipografía y pie legal. Cambia el material, no el
sistema.

## 3. Tres plantillas de carrusel

El sistema tiene tres tipos, no uno. Se elige por tema, no por gusto:

| Plantilla | Cómo se reconoce | Cuándo se usa |
|---|---|---|
| **Editorial** | foto del proyecto de fondo, serif grande, itálica dorada, contador y lockup | proyecto, lugar, operación |
| **Minimal** | sin foto: marco fino, serif enorme, aire, numerales fantasma | conceptos y niveles |
| **Ficha** | papel crema, retícula técnica, etiquetas medidas, tinta oscura | plano, documento, especificación |

Código: `theme: 'editorial' | 'minimal' | 'ficha'` en `src/carousels/content.ts`.
Un solo motor (`slides.tsx`) resuelve los tres; cambia el tema, no la escena.

## 3. Ya producido (carril C)

| Post | Título | Slides | Sale |
|---|---|---|---|
| **C2** | Cómo se lee un Título de Propiedad · editorial | 8 | **12 dic** |
| **C3** | El año completo · editorial | 8 | **19 dic** |
| **C4** | Cuatro niveles · minimal | 8 | **26 dic** |
| **C5** | El plano · ficha técnica | 8 | **2 ene** |

```
out/carruseles/c2-titulo/01..08.png     1080×1350  editorial
out/carruseles/c3-ano/01..08.png        1080×1350  editorial
out/carruseles/c4-niveles/01..08.png    1080×1350  minimal
out/carruseles/c5-plano/01..08.png      1080×1350  ficha
```

Motor: `src/carousels/slides.tsx` + `src/carousels/content.ts`.
Render: `scripts/carousels.py`.

### Sistema visual (v2)

Se apoya en el carrusel que ya estaba publicado y funcionaba, y se completa con
lo que traía la referencia:

| Elemento | Origen |
|---|---|
| Render del proyecto de fondo, desaturado y oscurecido | carrusel anterior |
| Serif grande + fragmento en itálica dorada | carrusel anterior |
| Filete de oro + antetítulo en versalitas | carrusel anterior |
| Lockup S'NARAI / Bucerías abajo a la izquierda | carrusel anterior |
| Contador 01/08 arriba a la derecha | referencia AGAR |
| **Cuatro columnas de nivel** con número y nota | referencia Casa Libertad |
| **Año en doce columnas** (barras) | referencia Casa Libertad |
| **Panel crema de cierre** con botón negro y pie legal en columnas | referencia Casa Libertad |
| Slide de documento a dos columnas (texto + papel) | referencia Casa Libertad |

Un contenido, dos formatos: 4:5 para el carrusel y 9:16 para historia.

## 3.1 Historias

Preferencia: **video**, no imagen. Las seis primeras (14–19 dic) son video de
12 s, sin voz, con la mecánica al final y música de Instagram encima.

```
out/historias/video/s-titulo.mp4        out/historias/video/s-el-ano.mp4
out/historias/video/s-quien-opera.mp4   out/historias/video/s-bucerias.mp4
out/historias/video/s-cuatro-niveles.mp4 out/historias/video/s-documento.mp4
```

Del 20 al 29 dic siguen los slides 9:16 de los carruseles, ya renderizados.

## 4. Pendiente: C1 · "Qué hay alrededor" (carril A)

Necesita material real. **No se produce sin fotos** y **no se produce con
capturas de Google**: la imagen `mapa_torre.webp` que existe trae atribución
Google/Maxar y no es publicable en un anuncio.

### Guion

| # | Slide | Copy | Material |
|---|---|---|---|
| 1 | Portada | **Bucerías, Riviera Nayarit.** *Un derecho, no un edificio.* | dron cenital o playa amplia |
| 2 | Ancla | **El mar, a pie.** | playa cercana, caminando |
| 3 | Ancla | **El pueblo, caminando.** | calle, mercado, banquetas |
| 4 | Pines | **Lo que hay alrededor.** | base aérea propia + 4 pines |
| 5 | Respiro | *(sin texto, logo dorado)* | foto enmarcada por vegetación |
| 6 | Distancias | **Cada ancla, a su distancia.** | tabla de minutos — **datos por confirmar** |
| 7 | Prueba | **Y todo eso, escrito.** | documento + sello |
| 8 | Cierre | **Comenta SNARAI y te mando el mapa.** | panel crema |

### Datos que necesito confirmar antes de escribir el slide 6

```text
Playa más cercana y minutos a pie        — sin confirmar
Centro de Bucerías                       — sin confirmar
Aeropuerto (Puerto Vallarta) por carretera — sin confirmar
Sayulita / Punta de Mita                 — sin confirmar
```

No se escribe un minuto que no esté medido. Mientras no haya dato, el slide 6 no
existe.

## 5. Material a grabar: lista y convención

### Dónde dejarlo

```text
~/Documents/Company/Crypto/Pandoras/Media/snarai-material/
  crudo/          todo lo que salga, sin recortar
  seleccion/      lo que ya elegiste
  MANIFEST.md     una línea por archivo con qué es y dónde se usó
```

### Cómo nombrarlo

```text
AAAA-MM-DD_lugar_toma_formato.ext

2026-12-18_playa-bucerias_amanecer_4x5.jpg
2026-12-18_calle-bucerias_banqueta_4x5.jpg
2026-12-19_dron-terreno_cenital-60m_16x9.mp4
```

Sin acentos, sin espacios, sin mayúsculas. `formato` es `4x5`, `9x16`, `16x9` o
`cuadrado`. Con eso puedo emparejar cada archivo con su slide sin adivinar.

### Tomas

| Toma | Formato | Para qué |
|---|---|---|
| Playa al amanecer y al atardecer | 4x5 y 9x16 | slides 2 y 5 |
| Calle del pueblo, mercado, letreros | 4x5 | slide 3 |
| Muros de piedra, vegetación, texturas | 4x5 | fondos y respiro |
| Acceso y camino al proyecto | 4x5 y video de 10 s | "cómo llegar" |
| Dron cenital del terreno, 3 alturas | 16x9 | **base de los pines** |
| Cielo limpio y mar sin gente | cualquiera | capas de texto |

Reglas: sin personas identificables sin consentimiento, sin placas, sin casas de
terceros reconocibles, sin filtros, HDR apagado.

## 6. Límites que no se negocian

- Sin precios, fases, rendimientos, "fraccionada", noches ni renta hotelera.
- Sin capturas de Google Earth o Maps.
- Sin distancias ni cifras inventadas: `—` hasta tener el dato.
- Los renders del desarrollador se marcan como render cuando se usen.
- `cover_vista.webp` es un render genérico: sirve como fondo abstracto
  desenfocado, nunca como "así se ve".

## 7. Qué falta después

1. C4 · "El plano" (carril B, con `render_torre` y `corte_lateral`).
2. C5 · "La operación" (carril C, reutiliza papel y escudo).
3. Convertir la serie de historias en plantilla de dato diario.
4. C1 cuando llegue el material.
