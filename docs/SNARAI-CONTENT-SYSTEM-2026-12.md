# Sistema de contenido S'Narai — diciembre 2026

**Estado:** plan y guiones para revisión. **Nada publicado.**
**Decisión de mecánica:** el CTA deja de ser “escríbenos por WhatsApp” y pasa a ser
**comentar `SNARAI`**; el bot responde por mensaje directo con el enlace de
WhatsApp. Aplica a video, carrusel y estático.

---

## 1. Por qué cambia el CTA

| Técnica vieja | Por qué ya no |
|---|---|
| “Link en bio” | el usuario tiene que salir del reel, buscar la bio y volver; se pierde |
| “Escríbenos por WhatsApp” | en un reel no hay WhatsApp: es una promesa que el usuario no puede cumplir en el momento |
| “Comenta SNARAI” | la acción ocurre **dentro** del reel, en un gesto de dos segundos; el bot responde solo y entrega el enlace en privado |

Beneficios medibles:

1. **Fricción mínima**: comentar es más barato que salir a la bio.
2. **Atribución**: el comentario queda asociado al post; el DM deja rastro en
   `social_dm_log`.
3. **Alcance**: los comentarios empujan distribución; el DM no se ve pero el
   comentario sí.
4. **Privacidad**: el enlace no se publica, se entrega por DM (imports
   controlados, sin exponer el número en el post).

Regla de copy: en el video **no se dice “WhatsApp”** ni “link en bio”. Se dice
“comenta SNARAI” — y en los reels largos, ni eso: el cierre deja las ganas.

## 2. Mecánica completa

```
Reel
 ├── CTA explícito (reels cortos): "Comenta SNARAI" en el cierre hablado
 └── CTA implícito (reels largos): el cierre deja una pregunta abierta
        ↓
Comentario o DM con la palabra SNARAI
        ↓
Webhook IG (firma con app secret del tenant)
        ↓
Respuesta privada: mensaje amable + enlace wa.me/18336529213?text=SNARAI
        ↓
WhatsApp (Hermes) → conversación → lead en CRM (project 17)
```

Pendiente técnico: el webhook ya resuelve el tenant (integración registrada) y
responde con el enlace; falta (a) rate limit por cuenta, (b) registro del DM en
`social_dm_log` verificado por evento real, (c) variantes de keyword
(`SNARAI`, `snarai`, con acento), (d) mensaje de bienvenida distinto si la
persona ya comentó antes.

## 3. Formatos

| Formato | Duración | Uso |
|---|---|---|
| **Corto** | 18–25 s | gancho + una idea + cierre de comentario |
| **Largo** | 45–60 s | historia con beats; sólo si hay sustancia real |
| Carrusel | 4–6 slides | educación paso a paso; el CTA va en el último slide |
| Estático | 1 imagen | frase + cover numerado |

Regla de retención para los largos: un beat cada 6–8 segundos, un solo mensaje
por escena, y el primer segundo nunca explica: incomoda.

## 4. Los 6 posts (para aprobación)

### 01 · “Qué es un Título de Propiedad” — corto, 23 s

- **Sistema:** Editorial. **Cover:** `statement`, número 01.
- **Gancho (0–2 s):** “Si compras un departamento en la playa, lo usas dos
  semanas. El resto del año lo pagas cerrado.”
- **Beats:** rejilla del año (2/52) → filas de gasto → sello → documento →
  tabla de estados.
- **Cierre:** “Comenta SNARAI, y te llega por mensaje.”
- **Métrica:** comentarios, DM enviados, leads.

### 02 · “2 de 52” — corto, 20 s

- **Sistema:** Dato. **Cover:** `data`, número 02, cifra 2.
- **Gancho:** “El año tiene 52 semanas. Tú usas dos.”
- **Beats:** rejilla que se enciende → contador → qué pasa con las otras 50 →
  quién las opera.
- **Cierre:** pregunta abierta: “¿Y las otras 50?”
- **Nota:** ningún número inventado; 52 y 2 son del calendario.

### 03 · “A pasos del mar” — corto, 25 s

- **Sistema:** Lugar. **Cover:** `place`, número 03.
- **Gancho:** “Bucerías no es Punta Mita. Eso es la ventaja.”
- **Beats:** foto del proyecto → pin → Zona Dorada → caminata al mar →
  servicios reales.
- **Cierre:** “Comenta SNARAI si quieres ver la zona.”
- **Cuidado:** “a pasos del mar” sólo si es demostrable; no inventar distancias.

### 04 · “Lo que hay en el documento” — corto-medio, 30 s

- **Sistema:** Prueba. **Cover:** `proof`, número 04.
- **Gancho:** “Nadie debería comprar un derecho sin ver el papel.”
- **Beats:** documento que se abre → cláusulas (sin mostrarlas completas) →
  sello → quién responde → gobernanza.
- **Cierre:** implícito: “El detalle está en el contrato, no en el reel.”
- **Regla:** nunca prometer lo que el documento no dice.

### 05 · “Por qué Bucerías” — **largo, 50 s**

- **Sistema:** Lugar + Dato. **Cover:** `place`, número 05.
- **Gancho (0–3 s):** “Todos miran Punta Mita. El inventario premium se acabó
  allí y la demanda se movió 40 minutos al norte.”
- **Beats (cada 7 s):** mapa → llegada de turismo → precios de entrada →
  qué se construye hoy → el proyecto → quién opera → qué queda para el
  titular.
- **Cierre:** “Si quieres el plano y los números, ya sabes dónde escribir.”
  (sin decir SNARAI ni WhatsApp: la gente comenta igual).
- **Por qué funciona largo:** hay una tesis, un giro y una prueba; no es
  relleno. Requiere mapa y datos verificables del mercado.

### 06 · “Un año con tu Título” — **largo, 55 s**

- **Sistema:** Editorial narrativo. **Cover:** `statement`, número 06.
- **Gancho:** “Te cuento cómo se ve un año si hoy compras un Título.”
- **Beats:** enero (reservas) → semana santa → verano (operación) → octubre
  (mantenimiento) → diciembre (cierre) → qué recibes y qué no.
- **Cierre:** “No es una promesa: es un calendario.”
- **Por qué funciona largo:** es una historia con fechas; el espectador se
  imagina usándolo.

## 5. Qué se mide (y con qué)

| Señal | Dónde |
|---|---|
| Comentarios con la palabra | IG (conteo) + `social_dm_log` |
| DMs enviados / fallidos | `social_dm_log` |
| Clics del enlace entregado | radar `/l/snrbio` (evento OPEN) |
| Leads capturados | `marketing_leads` (project 17) |
| Visitas web desde IG | GA4 `G-WVZRJYVVYG` + `utm_source=instagram` |
| Clic del footer al WhatsApp | evento `click_whatsapp` (GA) |

Regla: si una pieza no mueve al menos dos de estas señales, no se repite el
formato.

## 6. Calendario propuesto (2 semanas)

| Día | Pieza | Formato |
|---|---|---|
| Lun | 01 | corto |
| Mié | 02 | corto |
| Vie | 03 | corto |
| Lun | 04 | corto-medio |
| Mié | 05 | largo |
| Vie | 06 | largo |

Un reel largo por semana como máximo; el resto, cortos que alimentan el mismo
mecanismo.

## 7. Pendientes (para Hermes / Growth)

1. **Bot**: keyword con variantes y mensaje de bienvenida; límite por cuenta;
   registro en `social_dm_log` verificado con un evento real.
2. **Atribución**: que el enlace del DM lleve `?text=SNARAI%20dm` y que el radar
   registre el clic.
3. **Moderación**: regla escrita para comentarios con cifras o promesas de
   terceros.
4. **Assets**: mapa de Bucerías y datos de mercado verificables para el post 05;
   calendario de uso para el 06.
5. **Medición**: panel simple por pieza (comentarios → DMs → clics → leads).
6. **Producción**: biblioteca de componentes para no redibujar cada escena.

## 8. Herencia a tenants

Nada de este sistema es específico de S'Narai: keyword, mecánica, formatos y
medición son plantilla. Lo que cambia por tenant es el contenido, la voz y los
assets. Ver `HERMES-MEDIA-STUDIO-TENANTS.md` y `TENANT-DEVELOPER-HUB.md`.

---

## 9. El calendario vive en el portal

Implementado (no publicado todavía):

| Pieza | Dónde |
|---|---|
| Tabla | `content_calendar_items` (migración `0127`) |
| Plan como código | `apps/dashboard/src/lib/content/snarai-calendar.ts` |
| Seed idempotente | `scripts/seed-content-calendar.ts` → SQL |
| Vista | `/portal/<org>/calendar` |

Estado cargado para S'Narai (`snarai-2026-12`, 43 piezas):

```
reel      10   (6 marcadas para producir)
story     30   (1 marcada para validar)
carousel   2
static     1
```

Reglas de la vista: agrupa por semana, muestra formato, número de serie, gancho,
duración, estado y si está marcada para producir. Es de sólo lectura: aprobar y
producir es un acto aparte.

## 10. Cómo extender el calendario (30 / 60 / 90 días)

El plan es un arreglo tipado; el largo es un parámetro, no un rediseño:

1. **Cadencia**: posts lunes/miércoles/viernes; historias todos los días.
   Para 30 días son ~13 posts + 30 historias.
2. **Bloques temáticos**: cada semana tiene un tema (uso, operación, lugar,
   confianza, proceso). Las historias desarrollan el tema; los posts lo prueban.
3. **Estados**: `DRAFT` al crear, `APPROVED` al revisar, `PRODUCING`, `READY`,
   `PUBLISHED`. Sólo lo `APPROVED` con `is_produced` gasta créditos.
4. **Nunca** se generan 30 piezas de golpe: se produce por tanda semanal.
5. Para un tenant nuevo se copia la estructura, no el contenido: cambian voz,
   assets, mecanismo de CTA y métricas.

Costo de crecer: escribir el plan no cuesta créditos; producirlo sí. Por eso el
plan completo se aprueba antes de generar una sola línea de voz.

## 11. Historias (formato nuevo)

- **Duración**: 12–18 s. Más largas que un story típico, más cortas que un reel.
- **Estructura**: 5–6 beats, una frase por beat, sin karaoke (en historia se lee
  rápido).
- **Zona segura**: nada entre 0–220 px (perfil) y 1640–1920 px (barra de
  respuesta). El texto vive en el centro.
- **Cierre**: no pide comentario; la acción es responder o tocar el enlace.
- **Pieza de validación**: `out/IG-Story-01.mp4` (14.4 s), guion
  “Qué hay detrás de la palabra Título”.

Se producen en la misma tanda semanal que los posts, pero son diarias: el costo
de voz por historia es bajo (11–14 s de habla).

### Aprendizaje de la primera historia (validada)

La historia 01 funcionó, con dos correcciones para las siguientes:

1. **Falta el lenguaje visual del reel**: animación, bloques, gráficos. Una
   historia con sólo texto se siente pobre al lado de los posts. Las siguientes
   reutilizan la rejilla, el contador, los iconos y el sello del sistema.
2. **El texto aislado confunde**: una frase sin contexto se lee como aforismo.
   Cada historia debe abrir con un ancla (un objeto, una cifra, una pregunta) y
   cerrar con la frase que la vuelve concreta.

Regla nueva: una historia = un objeto visual + una frase. Si no hay objeto, no
es historia, es cita.

---

## 12. Reclasificación por duración (dic 2026)

Al revisar las primeras piezas quedó claro que **la duración manda el formato**:

| Formato | Duración | Beats | Bloques visuales |
|---|---|---|---|
| **Historia** | 12–18 s | 3–6 | 1 ancla visual + frase |
| **Reel** | 22–35 s | 7–10 | 4 o más bloques distintos |
| Carrusel | 4–6 slides | — | una idea por slide |

Consecuencia: el post 01 (23 s, 9 beats) y el post 02 (13.6 s, 5 beats) se
sienten a historia. Se conservan como historias y se producen **seis reels
nuevos** con más cuerpo: foto, diagrama, cifras, objetos y cierre.

Regla de producción: antes de generar voz, la pieza declara formato y duración
objetivo. Si no llega a 22 s con 7 beats, no es reel.

---

## 12. Etapa inicial y tiempo verbal (2026-12-19)

S'Narai aún no tiene obra en curso: la etapa inicial es la que reúne el capital
para arrancar el proyecto. El copy no debe explicar rendimientos, promesas ni
reglas internas, pero sí debe ser transparente con el momento del proyecto.

Regla editorial:

- **Presente** solo para lo que existe hoy: Bucerías, Zona Dorada, expediente,
  contrato, gobernanza, equipo, Data Room, etapa inicial.
- **Condicional / futuro del modelo** para lo que depende de cerrar la etapa,
  de la obra y de la operación: «cuando el edificio opere», «está pensado
  para», «el modelo contempla», «conforme al contrato».
- **Nunca** operación, ingresos, ocupación, fechas de obra ni resultados como
  hechos presentes.

Frase guía: «Lo que existe, en presente. Lo que depende de la obra y de la
operación, en condicional y conforme al contrato. Nada de fechas, cifras de
retorno ni promesas.»

Revisión y propuestas completas: `docs/SNARAI-COPY-REVIEW-2026-12-19.md`.
