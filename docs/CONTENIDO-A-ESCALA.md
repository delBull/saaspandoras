# Contenido a escala sin spam — S'Narai

**Estado:** análisis y plan. Nada se publica desde aquí; nada se automatiza sin
aprobación humana.
**Fecha de la investigación:** 10 de diciembre de 2026.
**Método:** políticas oficiales de Instagram/Meta y X verificadas en su URL
(§10); inventario y costos medidos sobre el estudio real
(`~/Documents/Company/Crypto/Pandoras/Media/snarai-studio`) con `ffprobe`,
`ffmpeg` 7.1.1 y dos renders Remotion cronometrados.
**Sellos usados:** `DOCUMENTADO` (lo dice la plataforma o su código publicado),
`MEDIDO` (comando ejecutado aquí), `SUPUESTO` (inferencia razonable),
`UNKNOWN` (no es público y no se inventa).

---

## 0. Veredicto

1. El modelo que usan las cuentas de miles de reels **no es "un video publicado
   mil veces"**: es una pieza madre atomizada en formatos distintos por canal.
   La diferencia importa porque es exactamente la línea entre distribución y
   spam (§1.5).
2. Nuestro contenido es **propio**. La política de "contenido no original" de
   Instagram no nos aplica; la que sí nos aplica es la de **spam por contenido
   repetitivo** (§1.3, §4).
3. El estudio ya aguanta el modelo: **18 reels, 17 historias, 4 carruseles, 8
   tarjetas de X y 4,085 caracteres de voz ya pagados** (12 reels de la serie,
   128 líneas) que se pueden reusar sin volver a gastar voz (§2).
4. De una pieza madre salen **9 superficies con 0 caracteres de voz nueva** y un
   solo derivado que exige voz (§3). El costo de un derivado es **1.2–1.6 s de
   ffmpeg** frente a **84 s** de un re-render completo de Remotion (§7).
5. El límite defendible es **3 derivados por plataforma por pieza madre**, y
   **nunca dos cortes del mismo clip en la misma plataforma**. La aritmética
   permite 36 ventanas por reel; publicarlas es peor que publicar 5 buenas (§4).

---

## 1. El modelo real

### 1.1 Qué es repurposing a escala y atomización — en 10 líneas

1. Se produce **una** pieza con sustancia (la "madre"): un video largo, una
   entrevista, un informe, una tesis.
2. Esa pieza se **atomiza**: se extraen unidades que se sostienen solas — un
   dato, una frase, un paso, una objeción, un antes/después.
3. Cada unidad se **re-empaqueta para un canal**, no se re-sube: el formato, la
   duración, el texto en pantalla y el arranque cambian.
4. La madre **no se republica** en el mismo canal: se reemplaza por sus
   derivados.
5. El gancho se reescribe por unidad; el cuerpo puede ser el mismo material.
6. El texto en pantalla hace el trabajo que el audio hacía en la madre.
7. Un mismo clip alimenta video, carrusel, historia, post de texto y correo —
   **cinco medios, un argumento**.
8. La frecuencia es consecuencia de la atomización, no el objetivo: se publica
   más porque hay más ángulos, no porque se repita el mismo.
9. Lo que se conserva siempre: tesis, voz de marca, prueba. Lo que cambia: el
   gancho, el corte, el formato y el cierre.
10. Cuando el punto 9 se invierte — cambia el formato pero no el argumento — el
    resultado es "teatro de atomización": sube el conteo, no el alcance.

> **Referencia del concepto:** la distinción repurposing (mismo mensaje, nuevo
> formato) / atomización (una pieza grande partida en piezas independientes por
> canal) está definida en la literatura de contenido B2B, no en las plataformas.
> Fuentes usadas: Demand Spring, glosario "Content Atomization"
> (<https://demandspring.com/glossary/content-atomization/>, consultado 10 dic
> 2026); Velocity Engine, "What is content atomization" (19 nov 2026,
> <https://www.velocityengine.co/blog/what-is-content-atomization>) — de aquí
> sale la noción de "atomization theater" y la prueba de conteo vs cobertura.

### 1.2 Qué hacen concretamente las cuentas grandes

No hay documento oficial que describa su operación — es práctica observada, así
que va marcada. Lo que sí está documentado es qué **recompensa** la plataforma
(§1.3), y las siete tácticas que siguen se alinean con eso:

| Táctica | Qué cambia de verdad | Sello |
|---|---|---|
| Cortes distintos del mismo video | el punto de entrada y el de salida, no el material | práctica observada |
| Ganchos diferentes | los primeros 1–3 s, hablados o en texto | práctica observada |
| Subtítulos distintos | idioma, tamaño, posición, karaoke vs bloque | práctica observada |
| Vertical / horizontal / 4:5 | el encuadre y la zona segura | práctica observada |
| Carrusel hecho de frames | el medio: imagen fija con texto encima | práctica observada |
| Post de texto derivado | el medio: solo palabras | práctica observada |
| Versión en otro idioma | el audio y el texto | práctica observada |

**La táctica que sí está documentada como premiada** es distinta a todas las
anteriores: Instagram publicó que en recomendaciones **sustituye la copia por el
original** cuando dos piezas son idénticas, y que **no sustituye si la pieza fue
cambiada de forma significativa** — "materialmente editada para convertirse en
un meme, una compilación de parodia, narrada con una voz en off nueva o remezclada
para expresar una reacción". Es decir: lo que la plataforma protege es **la
edición sustancial**, no la cantidad de publicaciones.
(`creators.instagram.com/recommendations-and-originality`, 30 abr 2024.)

### 1.3 Qué dicen las políticas (citado, con URL y fecha)

**Instagram / Meta — contenido no original.** Página oficial "Everything you need
to know about original content" (`creators.instagram.com/original-content-guidelines/`,
consultada 10 dic 2026). Tres frases que mandan:

- Qué cuenta como propio: "trabajo que creaste íntegramente o que refleja tu
  perspectiva única"; y "las ediciones materiales de contenido de terceros
  pueden considerarse originales cuando tu aportación mejora el contenido de
  forma significativa".
- La prueba operativa: *"si alguien pudiera quitar tu aportación a tu post o
  reel y el contenido sería prácticamente el mismo, probablemente necesita más
  de ti"*.
- Cómo se aplica: si la cuenta publica sobre todo reels/fotos/carruseles no
  originales, **puede quedar inelegible para recomendaciones**, y vuelve a ser
  elegible cuando "un porcentaje significativo" de lo publicado en **30 días**
  se considera original. *El porcentaje exacto no es público → `UNKNOWN`.*

**La cifra de "10 en 30 días".** No aparece en la página oficial: la prensa la
deriva del anuncio de abril 2024 (The Verge, 30 abr 2024,
<https://www.theverge.com/2024/4/30/24144571/instagram-algorithm-ranking-recommendations-reposted-content>).
Se usa solo como orden de magnitud → `SUPUESTO`.

**Instagram / Meta — spam.** Community Standards, sección Spam
(`transparency.meta.com/policies/community-standards/spam/`, última revisión del
registro 26 jun 2024, consultada 10 dic 2026). Dos frases:

- No se permite publicar o compartir contenido "a frecuencias muy altas", ni
  manual ni automáticamente.
- Y la que nos toca: *"podemos imponer restricciones a cuentas que actúan a
  frecuencias más bajas cuando están presentes otros indicadores de spam (por
  ejemplo, **publicar contenido repetitivo**) o señales de no autenticidad"*.

Esto es lo importante: **el umbral no es solo frecuencia, es repetición**. Bajar
el volumen sin cambiar el contenido no protege.

**Instagram — baja calidad de publicación.** Las propias guías de recomendación
listan como no elegible el "contenido asociado a publicación de baja calidad,
como contenido no original en gran parte reutilizado de otra fuente sin añadir
valor material" (`creators.instagram.com/recommendations-and-originality`), que
enlaza a la nota de Meta del 10 abr 2019 sobre reducir la distribución de
"contenido no original" y de "video compilado y publicado a partir de creadores
de contenido de terceros"
(`about.fb.com/news/2019/04/people-publishers-the-community/`). Y añade algo que
casi nadie cita: **"duplicar los castigos para reincidentes"** — a quien
reincide se le aplican degradaciones más estrictas durante un periodo fijo.

**X — contenido duplicado.** Automation rules (actualizadas abril 2026,
`help.x.com/en/rules-and-policies/x-automation`, consultada 10 dic 2026):

- *"No puedes publicar posts duplicados o sustancialmente similares **en una
  cuenta** o en varias cuentas que operes."* — la restricción **no es solo entre
  cuentas**: aplica a una sola.
- Platform manipulation and spam policy (`help.x.com/en/rules-and-policies/authenticity`):
  "Content Spam: no puedes compartir o publicar contenido de forma masiva,
  **duplicativa**, irrelevante o no solicitada"; y lista como prohibido
  "publicar y borrar el mismo contenido repetidamente" y "publicar
  repetidamente posts idénticos o casi idénticos, conocido como copypasta".
- Excepción explícita y útil: el cross-posting entre cuentas **sí** se permite
  "si está localizado a otro idioma".

### 1.4 Las señales que usan para detectar duplicados

| Señal | Qué es | Sello | Consecuencia para nosotros |
|---|---|---|---|
| **Hash perceptual de video (por frame)** | Meta publica `vPDQ` en abierto: hashea frames individuales con PDQ y compara "bolsas de hashes" | `DOCUMENTADO` (`github.com/meta/ThreatExchange`, `vpdq/README.md`) | El README dice literalmente que vPDQ **"soporta coincidencia de subsecuencia/clip"** y que TMK "está optimizado para videos idénticos de la misma duración". Comparar un corte de 15 s contra el reel de 30 s es el caso de uso previsto, no una forma de evadirlo |
| **Recorte / re-encode / cambio de resolución** | reescalados, crops, logos, marcas de agua | `DOCUMENTADO` | `SimSearchNet++` se entrenó explícitamente para ser "resistente a una mayor variedad de manipulaciones de imagen, como recortes, desenfoques y capturas de pantalla" (Meta AI, 19 nov 2020) y con `AugLy` (17 jun 2021). Recodificar **no** cambia la huella |
| **Audio** | huella de la pista sonora | `DOCUMENTADO` como concepto | Instagram dice que sustituye copias cuando "tiene confianza de que el contenido coincide **según señales de audio y visuales**" (30 abr 2024). Nuestros derivados comparten **la misma pista de voz**: es la señal más fuerte y la más fácil de detectar |
| **Texto / OCR** | texto en pantalla y caption | `DOCUMENTADO` parcial | `SimSearchNet++` "agrupa coincidencias con alta precisión usando verificación OCR" (Meta AI, 2020). Cambiar solo el titular no cambia el resto del texto |
| **Repetición en la cuenta** | frecuencia + similitud entre publicaciones propias | `DOCUMENTADO` | Community Standards: "publicar contenido repetitivo" es indicador de spam |
| **Veredicto del sistema de recomendación** | elegibilidad de la cuenta | `DOCUMENTADO` | Se consulta en **Account Status** dentro de la app; Instagram lo señala como el lugar donde se ve si la cuenta quedó inelegible y se apela |

Que Instagram **use exactamente** `vPDQ` en recomendaciones no está publicado:
lo publicado es que usa señales de audio y visuales y que tiene sistemas de
coincidencia de casi-duplicados corriendo sobre cada imagen subida a Instagram y
Facebook (`SimSearchNet`, Meta AI 12 may 2020: "se ejecuta en cada imagen subida
a Instagram y Facebook"). Asumir que un corte del mismo clip es "otro video" es
`SUPUESTO` en contra de la evidencia disponible.

### 1.5 La distinción que cambia todo

Casi toda la literatura de "contenido a escala" mezcla dos problemas distintos:

| | Contenido **ajeno** reciclado | Contenido **propio** repetido |
|---|---|---|
| Qué hace la plataforma | lo reemplaza por el original, etiqueta la copia, saca a la cuenta de recomendaciones | no hay original que preferir; entra por **spam / baja calidad / repetición** |
| Qué política aplica | Original Content Guidelines | Community Standards › Spam |
| Nuestro caso | **no aplica** | **aplica** |

Consecuencia práctica: no podemos escudarnos en "el contenido es nuestro". La
frase de Meta es sobre repetición, no sobre propiedad. Y la fatiga de audiencia
es un fenómeno aparte, que la propia plataforma reconoce: el responsable de
Instagram dijo en marzo de 2025 que *"si publicas muchas historias, puedes
obtener menos alcance. No es a propósito, no es por diseño, pero vemos que
sucede"* (recopilación de AMAs, `luanwise.co.uk/mosseri-ask-me-anything-instagram-updates-march2025`,
29 mar 2025 — cita de Mosseri, no documento de política: `DOCUMENTADO` como
declaración, no como regla).

---

## 2. Lo que ya tenemos (medido, no estimado)

Todo lo de esta sección salió de comandos ejecutados hoy sobre el estudio real.

### 2.1 Inventario

| Activo | Cantidad | Dónde | Estado |
|---|---|---|---|
| Guiones de reel en JSON | **11** (`p07`, `p09`, `p11`–`p19`) | `scripts/lines/*.json` | listo |
| Reeles de la serie **con voz pagada** | **12** (`p07`–`p19`; `p08` tiene su script propio `voice_p08.py`) | — | listo |
| Líneas de voz | **128** (118 en JSON + 10 en `voice_p08.py`) | — | una por escena, WAV propio |
| Caracteres de guion ya sintetizados | **4,085** (3,703 + 382 de `p08`) | — | costo hundido: reusar es gratis |
| WAV de voz en disco | **333** | `public/audio/` | reusables por línea |
| MP4 totales en `out/` | **95** (93 útiles + 2 obsoletos) | `out/` | 2,233 s de video, 437 MB |
| Reels finales en `out/entrega` | **18** | `out/entrega/*` | P07–P19, IG-Post-02..06, M10, M1 |
| Historias finales | **17** en `out/entrega` + 5 en `out/historias` | — | — |
| Carruseles | **4** × 8 slides = **32 PNG** | `out/carruseles/` | c2, c3, c4, c5 |
| Portadas | **29** | `out/portadas/` | 4:5 y 1:1, numeradas |
| Tarjetas de X | **8** | `out/x/` | pandoras-01..04, snarai-01..04 |
| Composiciones Remotion | más de 50 | `src/Root.tsx` | `ReelSerie`, `CarouselSlide`, `StorySlide`, `X-Card` son **parametrizadas** |

Nota de honestidad: el encargo decía "11 reels, 24 placas, 16 historias". Lo
medido es **12 reels de serie con voz** (11 con guion en `scripts/lines/` + `p08`
con script propio), **32 slides de carrusel en 4 carruseles** + **29 portadas**
(no 24 placas) y **22 historias** (17 + 5), no 16. Se usa lo medido.

### 2.2 La pieza madre, en números reales

`P12-Contrato`: 10 beats, 275 caracteres de voz, 14.50 s de voz dentro de
29.80 s de video. Cada escena dura `max(voz + 0.16, 2.90)` s, así que **cada
escena tiene entre 0.93 y 2.10 s de cola sin voz** (medido escena por escena).

Eso tiene una consecuencia técnica que vale todo el plan: **hay puntos de corte
limpios**. No en la frontera de escena —ahí arranca la voz siguiente— sino al
**final de la voz de cada escena**. Verificado con la envolvente de volumen de
`P12-Contrato.mp4`:

| t | media | lectura |
|---|---|---|
| 12.0 s | −21.7 dB | hablando |
| **12.9 s** | **−37.6 dB** | **fin de la voz de la escena 5** |
| 13.0 s | −37.8 dB | cola de la cama |
| 14.0 s | −36.6 dB | quieto |
| 14.5 s | −18.5 dB | **arranca la voz de la escena 6** |

Conclusión: el corte se hace en `inicio_escena_k + duración_voz_k`, que se lee
de `src/audio-timings-*.json`. Cortar en múltiplos de 2.90 s **parte la palabra**.

---

## 3. El mapa de derivación: 1 madre → N derivados

Madre = un reel de la serie (≈30 s, 10 beats, 275 caracteres de voz).

### 3.1 La tabla

| # | Derivado | Qué cambia | Qué se conserva | Voz nueva | Costo medido |
|---|---|---|---|---|---|
| 1 | Reel 9:16 completo | — (es la madre) | todo | **0** | render Remotion 84 s |
| 2 | Reel corto 9:16 (5 beats, ~15 s) | entrada y salida | voz, escenas, cama, cues | **0** | 1.21 s |
| 3 | Reel con otra entrada (beat 3 como gancho) | primer beat y orden de 2–3 beats | cierre y CTA | **0** | 1.21 s (corte) / 84 s (si se remezcla en Remotion) |
| 4 | Historia 9:16 (3 beats, ~12 s) | medio + duración | voz y tesis | **0** | 1.21 s |
| 5 | Carrusel 4:5 (5–6 slides) | medio: texto de los beats | tesis y prueba | **0** | 60 frames por slide (Remotion) |
| 6 | Clip 15 s para X / WhatsApp / Discord | contenedor, sin depender del audio | subtítulos quemados | **0** | 1.21 s |
| 7 | Post de texto en X (1–3 por pieza) | medio: solo palabras | tesis | **0** | 0 s |
| 8 | Bloque de correo / newsletter | medio | tesis y dato | **0** | 0 s |
| 9 | Versión en inglés **subtitulada** | idioma en pantalla | voz en español | **0** | 1 render |
| 10 | Versión en inglés **narrada** | idioma en voz | — | **~275 car.** | render + voz |

**Totales por pieza madre: 9 piezas (la madre + 8 derivados) con 0 caracteres de
voz, y 1 derivado que exige voz nueva.**

### 3.2 Qué cambia y qué se conserva, en una regla

| Se conserva siempre | Cambia por derivado |
|---|---|
| tesis, prueba, voz de marca, cifras | gancho (texto en pantalla y/o primer beat) |
| pista de voz ya pagada | duración y punto de entrada |
| cama musical y cues | formato (9:16 / 4:5 / 1:1 / texto) |
| zona segura y reglas de subtítulo | cierre y CTA por canal |

### 3.3 El costo real de la voz

| Caso | Costo en caracteres |
|---|---|
| Reusar una línea existente (118 disponibles) | **0** |
| Reordenar, recortar, cambiar subtítulos, cambiar formato, cambiar canal | **0** |
| Gancho hablado nuevo (no existe grabado) | ~30–40 car. por reel (medido sobre los ganchos de la serie: 35 car. en `p12`, 35 en `p19`) |
| Otro idioma narrado | ~275 car. por reel completo |
| Intro/outro nuevos | costo único, no por derivado |

El saldo de ElevenLabs (~4,000 caracteres, dato **`SUPUESTO`**: lo aportó el
usuario, no se puede leer desde el repo) equivale a **una serie completa**: los 12
reels ya producidos consumieron 4,085 caracteres. O a **~114 ganchos hablados
sueltos** (35 caracteres cada uno, medido sobre los ganchos de `p12` y `p19`). No
a las dos cosas. Con ese saldo, la decisión racional es: **cero caracteres en
derivados** y reservar todo para la siguiente serie hablada.

---

## 4. El límite honesto

### 4.1 La aritmética que engaña

Con 10 beats hay **36 ventanas contiguas de 3 beats o más** (calculado:
`(n−2)(n−1)/2`). En los 12 reels de la serie eso da **479 ventanas posibles**
(p07: 78, p09: 66, p11: 55, el resto entre 28 y 36). Un script puede emitir 479
archivos en menos de 10 minutos, a 1.21 s por corte. **Ese script sería el
problema, no la solución.**

### 4.2 El límite defendible

| Dimensión | Límite | Por qué |
|---|---|---|
| Derivados por pieza madre, **todas** las plataformas | **9** | son medios distintos, no repeticiones (§3.1) |
| Derivados por pieza madre, **misma plataforma** | **3** y de formato distinto (reel + historia + carrusel) | dos videos verticales del mismo material en la misma cuenta son, para cualquier sistema de coincidencia, el mismo video |
| Cortes del mismo clip en la misma plataforma | **1**, nunca dos | el hash por frame no distingue "otra entrada" de "el mismo video" |
| Repetición de una madre en la misma plataforma | **no antes de 30 días** | es la ventana que Instagram publica para recalcular originalidad (30 días) |
| Madres nuevas por semana | **1–2** | ver §5 |

### 4.3 Por qué 50 variantes del mismo clip es peor que 5 buenas

1. **La señal más fuerte es el audio, y es idéntica.** Instagram dice que
   sustituye copias cuando confía en la coincidencia "según señales de audio y
   visuales". 50 versiones comparten la misma pista de voz: 50 coincidencias
   perfectas.
2. **El corte no evade el hash, lo alimenta.** `vPDQ` está hecho para
   "coincidencia de subsecuencia/clip" (`vPDQ` README, Meta). Recodificar a otra
   resolución o cambiar el encuadre lo aborda `SimSearchNet++`, entrenado con
   recortes y capturas.
3. **"Repetitivo" ya es spam sin importar la frecuencia.** Community Standards
   de Meta: se restringen cuentas "que actúan a frecuencias más bajas cuando
   están presentes otros indicadores de spam (por ejemplo, publicar contenido
   repetitivo)". Publicar 5 al día en lugar de 5 a la semana no cambia el
   diagnóstico.
4. **La penalización escala con la reincidencia.** Meta documenta "duplicar los
   castigos para reincidentes" desde 2019. Una cuenta que insiste pierde la
   elegibilidad por periodos más largos, y la recuperación se mide por el
   porcentaje de piezas originales en 30 días.
5. **La audiencia se cansa antes que el algoritmo.** El propio responsable de
   Instagram: publicar mucho puede bajar seguidores a corto plazo, aunque suba el
   alcance a largo (`threads.com/@mosseri/post/C4gdWnovPU2`, 14 mar 2024); y las
   historias en exceso bajan su alcance (AMA, 29 mar 2025). En un producto que
   vende confianza sobre un activo inmobiliario, repetirse es peor que callar.
6. **El costo de oportunidad es real.** 5 piezas buenas con 3 derivados cada una
   son 15 superficies distintas; 50 variantes son 1 idea ocupando 50 espacios y
   quemando la cuenta para la siguiente idea.

**Lo que NO sabemos y no se inventa:** el umbral numérico exacto de repetición,
el porcentaje de "originalidad" que restaura la elegibilidad, y si un corte del
mismo clip dispara el mismo tratamiento que una copia de otra cuenta. Eso es
`UNKNOWN`. Lo que sí es `DOCUMENTADO`: el 30 días, que "repetitivo" es indicador
de spam, y que los sistemas de coincidencia corren sobre todo lo que se sube.

---

## 5. Plan para S'Narai

### 5.1 Volumen de referencia

Dato oficial útil: Instagram publica que las cuentas con **mayor crecimiento
neto de seguidores publican, en promedio, 10 o más reels al mes**
(`creators.instagram.com/faq`, consultado 10 dic 2026). Eso son **2–3 por
semana**, no 50.

| Superficie | Por semana | Por mes | Fuente |
|---|---|---|---|
| Reel en IG (madre) | 1 → 2 | 4 → 8 | 10+/mes oficial |
| Historia en IG (derivada) | 4–5 | 18–22 | ritmo diario menos domingo |
| Carrusel en IG (derivado) | 1 | 4 | 1 por madre |
| Post de texto en X (derivado) | 2–3 | 9–12 | 1–3 por madre |
| Clip en X / Discord / WhatsApp (derivado) | 2 | 8 | 1 por madre |
| Correo (derivado) | — | 1–2 | al cerrar cada bloque |

Con 2 madres/semana son **13–15 superficies semanales**, todas con el mismo
esqueleto y 0 voz nueva. Es el techo razonable: por encima de 3 piezas de video
vertical por semana en una cuenta de 1 cuenta y sin audiencia consolidada, la
señal de repetición empieza a competir con la de novedad.

### 5.2 El calendario de derivación (semana tipo)

Una madre por semana en el mes 1; dos a partir del mes 2.

| Día | Qué sale | Derivado de | Costo humano |
|---|---|---|---|
| **Lun** | Reel madre 9:16 en IG | — | aprobar y publicar |
| **Mar** | Historia 12 s (3 beats, sin CTA hablado) | #4 | aprobar |
| **Mié** | Post de texto en X (1 beat que se sostiene solo) | #7 | elegir beat |
| **Jue** | Carrusel 4:5 en IG (5–6 slides) | #5 | ordenar slides |
| **Vie** | Clip 15 s en X + Discord | #6 | aprobar |
| **Sáb** | Estado de WhatsApp 15 s | #6 | subir a mano |
| **Dom** | nada | — | — |

Regla de oro del calendario: **en una misma semana, la misma madre no ocupa dos
veces el mismo formato**. Reel el lunes y carrusel el jueves son dos medios; reel
el lunes y "reel corto" el martes son el mismo video dos veces.

### 5.3 Qué hacer con lo que ya está producido

| Situación | Acción |
|---|---|
| 18 reels renderizados, con el calendario corriendo del 5 dic al 14 ene | son 18 madres: a 1/semana cubren **4.5 meses**; a 2/semana, **9 semanas**. No hay que producir reels nuevos para tener volumen (cuántos están ya publicados: `UNKNOWN` desde el repo) |
| 17 historias ya renderizadas | publicar como historias **sin volver a derivarlas** |
| 4 carruseles ya renderizados | uno por semana durante un mes |
| 8 tarjetas de X | una por semana, dos meses |
| 4,085 car. de voz pagados | **no se tocan en derivados**; quedan íntegros para la siguiente serie hablada |

Corolario incómodo y útil: **el cuello de botella no es producción, es
publicación y respuesta**. Hoy `publisher.ts` publica por API solo lo que tiene
`approved = true`, y las historias y WhatsApp siguen siendo manuales
(`docs/SOCIAL-PLATFORM-PLAYBOOK.md` §2). Derivar más piezas no resuelve eso.

---

## 6. Riesgos y cómo se detectan con las métricas que ya existen

### 6.1 Qué se mide hoy (implementado)

| Señal | Tabla / dónde | Estado real |
|---|---|---|
| Alcance, guardados, compartidos, comentarios por pieza a 24 / 72 / 168 h | `content_metrics` | **IMPLEMENTED + WIRED**: `/api/cron/ig-metrics` → `collectIgDue()`, métricas `reach,saved,shares,comments,total_interactions` |
| Seguimientos y visitas al perfil | columnas `follows`, `profile_visits` en `content_metrics` | **IMPLEMENTED — NOT WIRED**: las columnas existen, el colector no las pide → quedan en `NULL` |
| Retención | columna `retention_pct` | **IMPLEMENTED — NOT WIRED**: no se captura |
| Decisión tomada por señal (`repost`, `carousel`, `scene`, `kill_hook`, `none`) | `content_decisions` | **IMPLEMENTED — NOT WIRED**: tabla vacía, nadie escribe |
| Comentario con la palabra clave → DM | `social_dm_log` (único por `network` + `external_id`) | **IMPLEMENTED + WIRED** |
| Leads y atribución | `marketing_leads`, `marketing_lead_events` | **IMPLEMENTED + WIRED** |
| Aprobación humana antes de publicar | `content_publications.approved` / `publisher.runDue()` | **IMPLEMENTED + WIRED**: `runDue` solo toma `approved = true` |

### 6.2 Riesgos, umbral propuesto y señal

Los umbrales son **propuesta**, no dato medido: `SUPUESTO` hasta que haya 8
semanas de historia.

| Riesgo | Cómo se ve | Umbral propuesto | Acción |
|---|---|---|---|
| **Duplicado / elegibilidad** | `Account Status` de la cuenta en la app (superficie oficial de Instagram) | cualquier aviso → parar | detener derivados 30 días y revisar qué pieza lo disparó |
| **Fatiga de audiencia** | `reach@168h` de cada derivado contra la mediana de las 5 piezas anteriores de la misma serie | < 60 % en 2 de 3 piezas | bajar a 1 madre y cambiar ganchos |
| **Caída de alcance por frecuencia** | misma serie de `reach`, tendencia de 3 semanas | 3 semanas seguidas a la baja | volver a 1 madre/semana |
| **El CTA se quemó** | DM por 1,000 de alcance (`social_dm_log` ÷ `content_metrics.reach`) | cae 40 % contra la línea base | cambiar mecánica (comentario → pregunta abierta) |
| **Hook agotado** | `saves/reach` de la misma familia de gancho | 3 piezas seguidas a la baja | matar la familia, no la pieza |
| **Seguidores netos negativos** | no lo tenemos: `follows` no se captura | `UNKNOWN` hoy | **primero** cablear `follows` en `collectIgDue`, luego decidir |

Sin `follows`, `profile_visits` y `retention_pct` cableados, **el riesgo de
saturación de audiencia no es medible**: solo se puede medir alcance y respuesta.
Eso es una carencia, no una métrica en cero.

---

## 7. Qué falta construir

### 7.1 `scripts/derive.py` — derivación sin re-render

Hoy cada variante exige `bunx remotion render` (medido: **83.6 s** y **84.4 s**
en dos corridas). Un derivado por ffmpeg cuesta **1.21 s** (corte), **1.64 s**
(recorte 4:5), **0.37 s** (8 frames). La diferencia es de **~55×**.

Qué debe hacer:

1. Leer `pieces.json` + `src/audio-timings-<clave>.json`.
2. Calcular la rejilla de cortes en `inicio_escena_k + voz_k` (nunca en
   múltiplos de 2.90 s — parte la palabra, verificado en §2.2).
3. Emitir por tipo:
   - `reel_corto` (5 beats), `reel_alt` (entrada en beat 3), `story` (3 beats),
     `clip_15s`: `ffmpeg -ss … -to … -c:v libx264 -crf 20 -preset veryfast`,
     con **fade de 120 ms** de audio en el corte (la cama sigue sonando a
     −38 dB, el corte se oye como salto de ambiente si no se funde).
   - `frames`: `ffmpeg -vf fps=1/3.7` a PNG para alimentar `CarouselSlide`.
4. Escribir un manifiesto por derivado
   (`out/derivaciones/<madre>/<derivado>.json`): madre, tipo, beats usados,
   `start`/`end`, duración, bytes, hash del archivo.
5. **Negarse a emitir** más de 3 derivados por madre por plataforma y más de un
   corte de video vertical por plataforma. El límite de §4 va en el código, no en
   la memoria de quien lo corre.

Lo que **no** debe hacer: tocar `src/`, generar voz, publicar, o re-renderizar
Remotion.

### 7.2 Lo demás

| Falta | Por qué | Tamaño |
|---|---|---|
| Columna `derived_from uuid` en `content_publications` | medir alcance del derivado contra el de la madre; hoy `series` no distingue | migración aditiva de 1 columna |
| Cablear `follows`, `profile_visits`, `retention_pct` en `collectIgDue` | sin eso el riesgo de fatiga no es medible (§6.2) | 1 archivo, `ig-metrics.ts` |
| Escribir en `content_decisions` cuando el umbral se cruza | la tabla existe y está vacía | 1 función + 1 cron |
| Composiciones 4:5 nativas | el recorte 4:5 de un 9:16 corta 285 px arriba y abajo y deja el subtítulo (banda 316–532) pegado al borde superior | usar `IG-Cover-4x5` / `CarouselSlide`, no `crop` |
| Voz local para el catálogo | `voice.config.json` ya define `local` (Qwen3-TTS). Es `$0` y calidad distinta: sirve para variantes, no para la serie | ya existe, sin cablear al flujo de reels |

**Advertencia medida sobre el 4:5:** medí el recorte (1.64 s, funciona
técnicamente) pero con `CAPTION_TOP = 316` y `CAPTION_MAX_LINES = 3`
(`src/components/reel-kit.tsx`), el subtítulo queda entre 31 y 247 px del borde
superior y el campo de comentario desaparece. **El crop es posible y visualmente
incorrecto.** Para 4:5 se usa la composición nativa.

---

## 8. Qué automatizar y qué no

Coherente con `docs/SOCIAL-PLATFORM-PLAYBOOK.md` §6 y con la regla del
ecosistema: **el sistema propone, la aprobación es humana.**

| Se automatiza | Requiere una persona |
|---|---|
| calcular la rejilla de cortes y emitir los MP4 | decidir qué madre se publica esta semana |
| recortar, fundir, re-encodear, extraer frames | elegir el gancho (es criterio editorial, no cálculo) |
| generar el manifiesto y los nombres de archivo | aprobar cada pieza (`approved = true`) |
| marcar la pieza como derivada de una madre | publicar historias y estados de WhatsApp (hoy manuales) |
| calcular reach vs mediana y **avisar** que un umbral se cruzó | decidir parar, matar un gancho o bajar la frecuencia |
| redactar el post de texto a partir de los beats | firmar la voz de la marca y el CTA |
| proponer "esta pieza se puede derivar a 4:5" | decidir si el 4:5 vale la pena |

Reglas duras que el automatismo **no** cruza:

1. **Nada se publica sin `approved = true`.** Ya está cableado en
   `publisher.ts`: `runDue()` filtra por `approved`. No se relaja.
2. **Nada se publica en dos plataformas el mismo día sin revisión**, porque el
   copy cambia por canal (§3.1) y el copy genérico es el que se lee como spam.
3. **El límite de derivados es una regla del sistema, no una preferencia.** Si el
   script no puede negarse a generar 50 variantes, el script está mal.
4. **Un derivado nunca genera voz.** Si un derivado necesita voz nueva, deja de
   ser un derivado: es una pieza nueva y hay que aprobarla como tal.
5. **Ninguna alerta publica ni borra nada.** `content_decisions` registra la
   propuesta; la persona decide.

---

## 9. Evidencia

| Claim | Evidencia / comando | Sello | Estado |
|---|---|---|---|
| 11 guiones de reel en JSON (+ `p08` aparte) | `ls scripts/lines` → 11 archivos (`p07,p09,p11..p19`); `scripts/voice_p08.py` tiene los otros 10 versos | MEDIDO | verificado |
| 128 líneas / 4,085 caracteres de guion | suma sobre `scripts/lines/*.json` (3,703 car. en 118 líneas) más `voice_p08.py` (382 car. en 10 líneas) | MEDIDO | verificado |
| 333 WAV de voz | `find public/audio -name "*.wav" \| wc -l` → 333 | MEDIDO | verificado |
| 95 MP4, 2,233 s, 437 MB | `find out -name "*.mp4"` + `ffprobe` por archivo | MEDIDO | verificado |
| 18 reels y 17 historias finales en `out/entrega` | `find out/entrega -name "*.mp4"` + filtro por nombre | MEDIDO | verificado |
| 4 carruseles × 8 slides, 29 portadas, 8 tarjetas X | `find out/carruseles`, `out/portadas`, `out/x` | MEDIDO | verificado |
| Re-render completo = 83.6 s / 84.4 s | `bunx remotion render … ReelSerie --props` (2 corridas) | MEDIDO | verificado |
| Derivado por ffmpeg = 1.21–1.64 s; 8 frames = 0.37 s | `ffmpeg` + cronómetro de shell sobre `P12-Contrato.mp4` | MEDIDO | verificado |
| Corte limpio en fin de voz, no en frontera de escena | envolvente `volumedetect`: 12.9 s = −37.6 dB, 14.5 s = −18.5 dB | MEDIDO | verificado |
| Recorte 4:5 rompe el diseño | `crop=1080:1350:0:285` + `CAPTION_TOP=316`, `CAPTION_MAX_LINES=3` | MEDIDO + INSPECCIÓN | verificado |
| `runDue()` solo publica `approved = true` | `apps/dashboard/src/lib/content/publisher.ts:126-133` | INSPECCIÓN | preexistente |
| `ig-metrics` captura reach/saves/shares/comments a 24/72/168 h | `apps/dashboard/src/lib/content/ig-metrics.ts` + `packages/db/sql/2026-12-content.sql:52` | INSPECCIÓN | preexistente |
| `follows`, `profile_visits`, `retention_pct` no se capturan | columnas en `content_metrics`, ausentes en `METRICS` de `ig-metrics.ts` | INSPECCIÓN | preexistente, **NOT WIRED** |
| `content_decisions` vacía | tabla creada en `2026-12-content.sql:71`, sin escritores | INSPECCIÓN | **NOT WIRED** |
| Instagram sustituye copias por el original según "audio y visual signals" | `creators.instagram.com/recommendations-and-originality`, 30 abr 2024 | DOCUMENTADO | cita verificada |
| Instagram publica ventana de 30 días para recuperar elegibilidad | `creators.instagram.com/original-content-guidelines/` | DOCUMENTADO | cita verificada |
| Meta: "publicar contenido repetitivo" es indicador de spam | `transparency.meta.com/policies/community-standards/spam/` | DOCUMENTADO | cita verificada |
| Meta: castigos más estrictos para reincidentes | `about.fb.com/news/2019/04/people-publishers-the-community/` | DOCUMENTADO | cita verificada |
| X prohíbe duplicados "en una cuenta" | `help.x.com/en/rules-and-policies/x-automation`, abril 2026 | DOCUMENTADO | cita verificada |
| `vPDQ` soporta coincidencia de subsecuencia/clip | `github.com/meta/ThreatExchange`, `vpdq/README.md` | DOCUMENTADO | cita verificada |
| SimSearchNet++ resiste recortes, desenfoques y capturas | Meta AI, 19 nov 2020 | DOCUMENTADO | cita verificada |
| Cuentas de mayor crecimiento publican 10+ reels/mes | `creators.instagram.com/faq` | DOCUMENTADO | cita verificada |
| Saldo de ~4,000 caracteres en ElevenLabs | aportado por el usuario; no legible desde el repo | SUPUESTO | sin verificar |
| Umbral exacto de "repetitivo" y % de originalidad para recuperar elegibilidad | no publicado | UNKNOWN | — |
| Que Instagram use vPDQ en recomendaciones | no publicado; se infiere de las señales de audio/visuales | SUPUESTO | — |
| "10 posts en 30 días" | prensa (The Verge, 30 abr 2024), no la página oficial | SUPUESTO | — |

Comandos de validación ejecutados (resultado real, no proyectado):

```
ffmpeg -version                      → 7.1.1
bunx remotion render … ReelSerie     → 83.6 s (p12) / 84.4 s (p13)
ffmpeg -vf crop=1080:1350:0:285      → 1.64 s
ffmpeg -ss 0 -t 14 -c:v libx264      → 1.21 s
ffmpeg -vf fps=1/3.7 (8 PNG)         → 0.37 s
find public/audio -name "*.wav" | wc -l            → 333
find scripts/lines -type f | wc -l                 → 11
```

`bun x tsc --noEmit`: **no aplica** — este cambio es solo documentación, no toca
TypeScript.

---

## 10. Fuentes

| Fuente | URL | Fecha del contenido | Consultada |
|---|---|---|---|
| Instagram for Creators — "Helping Creators Find New Audiences" | https://creators.instagram.com/recommendations-and-originality | 30 abr 2024 | 10 dic 2026 |
| Instagram for Creators — "Everything you need to know about original content" | https://creators.instagram.com/original-content-guidelines/ | sin fecha en página | 10 dic 2026 |
| Instagram for Creators — FAQ (frecuencia de reels) | https://creators.instagram.com/faq | sin fecha en página | 10 dic 2026 |
| Instagram for Creators — "Rewarding original creators" (extiende a fotos y carruseles) | https://creators.instagram.com/blog/rewarding-original-creators-on-instagram | 30 abr 2026 | 10 dic 2026 |
| Meta Transparency — Community Standards: Spam | https://transparency.meta.com/policies/community-standards/spam/ | registro al 26 jun 2024 | 10 dic 2026 |
| Meta — "People, Publishers, the Community" | https://about.fb.com/news/2019/04/people-publishers-the-community/ | 10 abr 2019 | 10 dic 2026 |
| Meta AI — near-duplicate detection (SimSearchNet++) | https://ai.meta.com/blog/heres-how-were-using-ai-to-help-detect-misinformation/ | 19 nov 2020 | 10 dic 2026 |
| Meta AI — SimSearchNet y AugLy | https://ai.meta.com/blog/augly-a-new-data-augmentation-library-to-help-build-more-robust-ai-models/ | 17 jun 2021 | 10 dic 2026 |
| Meta — ThreatExchange, `pdq` / `tmk` / `vpdq` | https://github.com/meta/ThreatExchange | — | 10 dic 2026 |
| X — Automation rules | https://help.x.com/en/rules-and-policies/x-automation | actualizado abril 2026 | 10 dic 2026 |
| X — Platform manipulation and spam policy | https://help.x.com/en/rules-and-policies/authenticity | noviembre 2024 | 10 dic 2026 |
| Adam Mosseri — frecuencia y seguidores | https://www.threads.com/@mosseri/post/C4gdWnovPU2 | 14 mar 2024 | 10 dic 2026 |
| Adam Mosseri — AMAs marzo 2025 (recopilación) | https://www.luanwise.co.uk/mosseri-ask-me-anything-instagram-updates-march2025 | 30 mar 2025 | 10 dic 2026 |
| The Verge — algoritmo y reposts | https://www.theverge.com/2024/4/30/24144571/instagram-algorithm-ranking-recommendations-reposted-content | 30 abr 2024 | 10 dic 2026 |
| Demand Spring — Content Atomization | https://demandspring.com/glossary/content-atomization/ | 25 may 2026 | 10 dic 2026 |
| Velocity Engine — "What is content atomization" | https://www.velocityengine.co/blog/what-is-content-atomization | 19 nov 2026 | 10 dic 2026 |

**Documentos del repo que este plan respeta:** `docs/SOCIAL-PLATFORM-PLAYBOOK.md`
(audio por formato, canales, qué se automatiza), `docs/METRICAS-Y-ALERTAS.md`
(el resumen de los lunes y la regla de no rellenar con ceros),
`docs/SNARAI-CONTENT-SYSTEM-2026-12.md` (formatos y mecánica del CTA),
`docs/HERMES-MEDIA-STUDIO-TENANTS.md` (el estudio local como M0).
