# Inventario del estudio · qué es sistema, qué está superado y qué se puede borrar

**Fecha:** 14 de diciembre de 2026
**Alcance:** `/Users/Marco/Documents/Company/Crypto/Pandoras/Media/snarai-studio` (6.2 GB) cruzado con la base de contenido y con el daemon de publicación.
**Estado:** inspección. No se borró nada. No se movió nada.

---

## 1. Veredicto en una línea

El estudio guarda **seis generaciones** de la misma campaña; sólo dos están vivas. Pero antes de borrar hay que entender dos cosas que nadie había medido: **existen dos calendarios en paralelo**, y **el que publica de verdad ya no depende de estos archivos**.

---

## 2. El hallazgo crítico: dos calendarios

Hay dos colas de publicación que no se conocen entre sí.

| | Base de datos | Archivo |
|---|---|---|
| dónde | `content_publications` + `x_posts` | `out/schedule.json` |
| quién publica | cron de Vercel | `launchd com.pandoras.snarai.publish`, 20:00 diario |
| piezas pendientes aprobadas | **58** (IG 30 + X 28) | **52** |
| rango | 23 dic → 18 feb | 8 dic → 14 ene |
| primera pieza | 23 de diciembre | **8 de diciembre** |

Evidencia:

```text
psql  content_publications  status=pending · approved=true   → 30 (15 reel · 9 story · 6 carousel)
psql  x_posts               status=pending · approved=true   → 28
python out/schedule.json                                      → 55 items · 3 published · 52 pending · approved=true
```

Eso explica una confusión que arrastrábamos: cuando se dijo «no hay nada entre el 14 y el 22 de diciembre», era cierto **en la base** y falso **en el archivo**, que sí tiene piezas el 14, 15, 16, 17, 18, 19, 20, 21 y 22.

### Por qué el archivo no está publicando

El daemon corre, pero se cancela solo. Últimas seis ejecuciones, del log:

```text
Cancelado: falta --confirm-duplicate-risk. El cron de Vercel ya publica esta cuenta desde la base de datos.
```

La guarda funciona y está bien puesta. Pero deja un arma cargada: **52 piezas marcadas `approved: true` y `pending`** que saldrían de golpe si alguien ejecutara el script con `--confirm-duplicate-risk`.

Además `launchctl list` marca el job con **último estado 1** (fallo): la corrida anterior falló por red antes de llegar a la guarda.

### La buena noticia, y es la que habilita todo

**El calendario de la base no depende de ningún archivo local.** Las 30 piezas de Instagram apuntan a Vercel Blob:

```text
psql  media_urls::text like '%blob.vercel-storage.com%'   → 30 de 30
psql  media_urls::text like '%out/%'                      → 0
```

Y los 28 posts de X **no llevan imagen** (`image_url` nulo en los 28): son texto y un enlace.

Conclusión: **borrar `out/` no rompe nada de lo que está agendado.** Lo que sí rompe es borrar lo que referencia `schedule.json`, porque ese archivo sigue apuntando a rutas locales.

---

## 3. Mapa de `out/` · 1.8 GB en 26 carpetas

### 3.1 Vigente: el sistema de hoy

| Carpeta | Tamaño | Qué es |
|---|---:|---|
| `copy-test/` | 134 M | el banco de pruebas del copy. v1 → v5; **v5 es lo último** (las tres variantes de `s1-01`) |
| `tanda-final/` | 101 M | las doce piezas con la voz canónica, repartidas por T5 / T7 / T8 / T9 |
| `pilares-v2/` | 96 M | el sistema nuevo de reels (`ReelV2`) |

### 3.2 Sostiene al daemon: no borrar sin desactivarlo primero

Medido: `schedule.json` sólo menciona **cuatro** carpetas, y ninguna más.

```text
 33 rutas   out/historias
 32 rutas   out/carruseles
 18 rutas   out/tandas
 18 rutas   out/portadas
```

| Carpeta | Tamaño | Qué es |
|---|---:|---|
| `historias/` | 95 M | las 33 historias (`IG-Story-01…05`, `video/s-*.mp4`) |
| `carruseles/` | 23 M | los PNG de los cuatro carruseles `c2/c3/c4/c5` |
| `tandas/` | 94 M | tandas A–F: `IG-Post-02…06`, `M10`, `MACRO`, `P07…P19` |
| `portadas/` | 17 M | las 18 portadas de reel (`.jpg`) |
| `entrega/` | 181 M | **copia fechada** de lo anterior, una carpeta por día del 5 dic al 14 ene |

`entrega/` es redundante con `tandas/` + `historias/` + `portadas/` + `carruseles/`: mismos archivos, reorganizados por fecha de publicación. 181 M duplicados, y **no aparece en `schedule.json`**.

### 3.3 Superado: generaciones anteriores de la misma campaña

| Carpeta | Tamaño | Qué fue |
|---|---:|---|
| `tanda-real/` | 233 M | la tanda del modo `documento`, 4 piezas de 26–28 s. Superada por `tanda-final/` |
| `modos/` | 89 M | validación de los cuatro modos (`documento`, `pregunta`, `contraste`, `lugar`) |
| `tanda-a2/` | 50 M | siete reels cortos con voz ElevenLabs |
| `tanda-d/` | 39 M | cuatro piezas más de la misma serie |
| `pilares-1-2/` | 32 M | **la versión anterior de las mismas doce** que hoy están en `tanda-final/` |
| `tanda-a/` | 25 M | cuatro reels con voz ElevenLabs |
| `tanda-b/` | 2.6 M | cuatro carruseles (los PNG viven en `carruseles/`) |

### 3.4 Pruebas y ruido

| Carpeta | Tamaño | Qué es |
|---|---:|---|
| `templates-v2/` | 27 M | pruebas de plantilla, incluida la referencia `t9-premium-prueba.png` |
| `demos/` | 20 M | demos de sistema |
| `pruebas/` | 19 M | primeras tres piezas, voz ElevenLabs `ojGau167…` |
| `voces-blend/` | 14 M | banco de mezclas de voz (de aquí salió `sn_oficial`) |
| `premium/` | 51 M | **ARK**, otra marca |
| `covers/` | 9.6 M | portadas sueltas |
| `x/` | 2.8 M | tarjetas de X |
| `samples/` | 2.6 M | muestras |
| `templates/` | 2.2 M | pruebas de plantilla |
| `voces-prueba/` | 1.4 M | muestras de voz |
| `_obsoletos/` | 2.4 M | ya marcado obsoleto por nosotros el 8 de dic |

### 3.5 Archivos sueltos en `out/`

46 archivos, **160 M**, de los cuales **30 son `ark-*.mp4`**. ARK es otro proyecto, otra marca, otras redes.

### 3.6 La auditoría de ARK

```text
out/premium/                    51 M
out/ark-*.mp4 (30 archivos)     ~110 M
src/scenes/ark-* (12 módulos)   dentro de 676 K
```

Son **~160 M de una marca distinta** viviendo en el mismo estudio, y 14 composiciones registradas en `Root.tsx`.

---

## 4. Mapa de `src/` · 93 composiciones registradas

`src/Root.tsx` declara **93 composiciones**. Eso no es un sistema, es un archivo histórico.

| Familia | Composiciones | Estado |
|---|---:|---|
| `Ark-*` | 14 | otra marca |
| `Tanda-*` | 11 | generaciones de la campaña |
| `Modo-*` | 6 | validación de modos |
| `Pilar-*` | 2 | placa y tarjeta |
| `Template-T1…T9` | 4 registradas | **activas** |
| `CopyTest-*` | variables | banco de pruebas |
| `Reel-*`, `IG-*`, `Story*`, `P0x-*`, `X-Card`, `PROTO-Galaxia` | ~50 | histórico y experimentos |

Módulos de plantilla, que son pocos y están todos vivos:

```text
src/templates/registry.ts     catálogo T1–T9 + rotación
src/templates/subtitle.tsx     el bloque de texto compartido
src/templates/T7Grid.tsx
src/templates/T8Linea.tsx
src/templates/T9Premium.tsx
src/templates/T9Layers.tsx     capas photo / prop / diagram
src/templates/T9Piece.tsx
```

Ese es el sistema real: **siete archivos**. Todo lo demás en `src/` es historia o es ARK.

---

## 5. Pesos que no son contenido

| Qué | Tamaño | Nota |
|---|---:|---|
| `node_modules/` | 1.9 G | se reinstala |
| `.venv/` | 1.6 G | whisper + herramientas; **vivo** |
| `tmp/` | 324 M | intermedios: `tanda-real-antes` 50 M, `gemini-ceiling.wav` 35 M, `clips24` 34 M, `premium-check` 31 M |
| `.venv-kokoro/` | 141 M | **vivo**, es la voz |
| `kokoro-v1.0.onnx` | 310 M | **vivo** |
| `scripts/` | 1.8 M · 96 archivos | de los cuales ~20 son de la campaña actual |

---

## 6. Qué se puede borrar, por orden de seguridad

### Nivel A · sin tocar nada de lo agendado · **≈ 326 M**

```text
tmp/                       324 M   intermedios; se regeneran
  └ tanda-real-antes 50 M · gemini-ceiling.wav 35 M · clips24 34 M · premium-check 31 M
_obsoletos/                2.4 M   ya marcado
```

### Nivel B · generaciones superadas · **≈ 470 M**

```text
tanda-real/   233 M
modos/         89 M
tanda-a2/      50 M
tanda-d/       39 M
pilares-1-2/   32 M   ← mismas doce, versión vieja
tanda-a/       25 M
tanda-b/      2.6 M
```

Ninguna de estas carpetas aparece en `schedule.json`: se comprobó ruta por ruta y el archivo sólo menciona `historias`, `carruseles`, `tandas` y `portadas`.

### Nivel C · ruido · **≈ 87 M**

```text
templates-v2/ 27 M · demos/ 20 M · pruebas/ 19 M · voces-blend/ 14 M
covers/ 9.6 M · x/ 2.8 M · samples/ 2.6 M · templates/ 2.2 M · voces-prueba/ 1.4 M
```

### Nivel D · ARK, otra marca · **≈ 160 M**

Requiere decisión: si ARK vive en otro lado, sale del estudio entero — `out/premium/`, los 30 `ark-*.mp4`, `src/scenes/ark-*` y sus 14 composiciones.

### Nivel E · sólo con el daemon desactivado

```text
tandas/ 94 M · historias/ 95 M · carruseles/ 23 M · portadas/ 17 M · entrega/ 181 M
```

`entrega/` (181 M) es una **copia fechada** de las otras cuatro y no está referenciada: se puede borrar sola sin tocar nada más. Las otras cuatro sostienen `schedule.json`: primero se retira el daemon o se vacía ese archivo.

---

## 7. Lo que NO se puede borrar

```text
src/templates/*            el sistema de siete archivos
src/tanda-final/Piece.tsx  el adaptador que reparte T5/T7/T8/T9
src/pilares-v2/ReelV2.tsx  la profundidad de T5
out/copy-test/v5/          la pieza que aprobaste
out/tanda-final/           las doce con la voz canónica
.venv/ .venv-kokoro/       el motor de audio
kokoro-v1.0.onnx · voices-custom.bin
```

Y una advertencia: **`out/schedule.json` es un arma cargada**. 52 piezas `approved: true` que sólo esperan un `--confirm-duplicate-risk`. Antes de depurar conviene dejarlo en `approved: false` o archivarlo como histórico, o el día menos pensado salen 52 publicaciones de golpe.

---

## 8. Qué es «el sistema» hoy, en una frase

```text
copy      dulse/docs/CONTENIDO-PILARES-1-2.md + NARRATIVA-SERIES.md
voz       sn_oficial (Kokoro local, coste 0) · Gemini como escalón siguiente
plantilla T9 premium  ← decidido el 14 de dic con la variante A
calendario content_publications + x_posts  →  cron de Vercel  →  Vercel Blob
legado    out/schedule.json + launchd, neutralizado por guarda
```

Todo lo que no sea una de esas cinco líneas es historia, ruido o ARK.

---

## 9. Confirmación de la clasificación

| Afirmación | Evidencia | Sello |
|---|---|---|
| hay dos calendarios | 58 pendientes en base · 52 en `schedule.json` | MEDIDO |
| el daemon está neutralizado | 6 líneas «falta --confirm-duplicate-risk» en `schedule.err.log` | MEDIDO |
| el calendario de la base no depende de `out/` | 30/30 `media_urls` son Blob · 28/28 X sin imagen | MEDIDO |
| `entrega/` duplica a las otras cuatro | mismos nombres de archivo, reorganizados por fecha; no aparece en `schedule.json` | MEDIDO |
| las carpetas del Nivel B no aparecen en `schedule.json` | el archivo sólo referencia 4 carpetas: `historias` 33 · `carruseles` 32 · `tandas` 18 · `portadas` 18 | MEDIDO |
| 93 composiciones registradas | `grep -c "<Composition" src/Root.tsx` | MEDIDO |
| ARK son ~160 M | `out/premium` 51 M + 30 mp4 + 12 módulos | MEDIDO |
| borrar `out/` no rompe lo agendado | las 30 piezas de IG ya están en Blob | MEDIDO |
| qué hay dentro de `tmp/*` | `du` por carpeta | MEDIDO |
| el estudio se queda en 6.2 GB | `du -sh .` | MEDIDO |

---

## 10. Lo que esto implica para la decisión A

Elegiste la variante **A · T9 premium** para `s1-01`. Para que esa decisión sea el sistema y no una pieza suelta, hacen falta cuatro cosas, y sólo una es de código:

```text
1. promover src/copy-test/v5/Piece.tsx como el camino de render de las doce
2. placa de cierre: el audio no narra el CTA (fila 7 del guion)
   → una línea de ~2.5 s con Kokoro, coste 0
3. la capa del calendario en la página 5 es una retícula de alambre
   → sustituirla, porque es exactamente la lectura que rechazaste
4. arte de las seis escenas que hoy se sustituyen:
   puerta · sello · pasillo · dos hojas · manos · documento cerrado
```

El punto 4 depende del copy: si `s1-01` sigue diciendo «una compra» sin nombrar qué, el brief es genérico y el arte se tira. Si dice qué, el brief es concreto y sirve para las cuatro de S1.

---

## 11. La guarda, puesta el 14 de diciembre

**Qué se hizo.** Se respaldó la cola y se desactivó cada pieza pendiente.

```text
respaldo    out/_legado/schedule-antes-de-la-guarda-2026-12-14.json   (25 386 bytes)
cambio      52 items  approved: true → false
             + campo «guarda» explicando por qué
             + claves _archivado / _nota / _guardado_en en la raíz del archivo
intacto     los 3 items ya publicados
```

**Por qué es seguro.** El publicador ya filtra por esa bandera:

```text
scripts/publish_schedule.py:237
  if item["status"] == "published" or not item.get("approved") or not due:
      continue
```

**Verificación.** Simulación completa, sin publicar:

```text
.venv/bin/python scripts/publish_schedule.py --dry-run
  → 55 líneas «pendiente» · 0 piezas listas para salir
```

Desde este momento, ni con `--confirm-duplicate-risk` sale nada de ese archivo: no hay nada aprobado.

---

## 12. El catálogo local, para previsualizar y validar

**Qué es.** Una página autocontenida que recorre `out/`, deja fuera ARK y el resto de marcas, y muestra cada archivo de S'Narai con vista previa, ruta relativa y tamaño.

```text
archivo     out/CATALOGO.html                 134 KB
generador   scripts/catalogo.py               (no hay git en el estudio: vive en disco)
alcance     550 archivos · 0.85 GB · 10 secciones
comprobado  550 referencias, 0 rutas rotas
```

| § | Sección | Archivos | Peso |
|---:|---|---:|---:|
| 1 | Lo que aprobaste hoy (`copy-test/v5`) | 39 | 50 MB |
| 2 | El copy cerrado (`copy-test`: v1·v2·v3·v4) | 52 | 57 MB |
| 3 | Producción con la voz canónica (`tanda-final`, `pilares-v2`) | 38 | 53 MB |
| 4 | Legado vivo (`tandas`, `historias`, `carruseles`, `portadas`) | 129 | 229 MB |
| 5 | Copia fechada (`entrega`) | 101 | 181 MB |
| 6 | Generaciones superadas (7 carpetas) | 98 | 223 MB |
| 7 | Pruebas sueltas | 29 | 54 MB |
| 8 | Banco de voces | 40 | 10 MB |
| 9 | Plantillas en prueba | 22 | 12 MB |
| 10 | Obsoleto y archivo de la guarda | 2 | 2 MB |

**Qué queda fuera a propósito.** `out/premium/` (51 M), los 30 `ark-*.mp4` sueltos (~110 M) y los 12 módulos `src/scenes/ark-*`: otra marca, y se quedan donde están por indicación del dueño. También quedan fuera los intermedios en `.work/` y `.clean/`, que no son entregables.

**Cómo se usa.** Se abre en el navegador; los videos reproducen al pasar el cursor, las imágenes cargan al hacer scroll, y cada tarjeta muestra la ruta relativa exacta bajo la vista previa.

---

## 13. Estado tras esta pasada

```text
borrado        nada
movido         nada
escrito        out/_legado/schedule-antes-de-la-guarda-2026-12-14.json
               out/schedule.json (52 desactivadas)
               out/CATALOGO.html
               scripts/catalogo.py
```

Los niveles A a E del §6 siguen **sin ejecutar**. El orden propuesto es: el dueño revisa el catálogo, confirma qué no necesita, y entonces se ejecuta nivel por nivel empezando por el A.
