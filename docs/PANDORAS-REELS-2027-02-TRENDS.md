# Pandora's · Tanda 4 (mar–abr 2027) — Reels con ganchos de tendencia, keywords, entrega, embudo y métricas

**Estado:** paquete de producción para ReelsStudio (lo produce Marco).
**Objetivo:** 8 reels verticales + 6 historias + 1 carrusel FB/LinkedIn con ganchos de formato tendencia (POV "si yo tuviera…", "3 señales", contraste, checklist guardable).
**Reglas:** un solo CTA por pieza; sin promesas de rendimiento/liquidez; sin cifras inventadas; 1080×1920 · 30 fps · cama `bed-pandoras.mp3` a −30 dB · `loudnorm=I=-16:TP=-2:LRA=11` · `alimiter=0.85`.

## 0. Keywords, landings y materiales de valor (reutilizar, no crear nuevos)

Usar las 4 keywords ya configuradas en `projects.extra_config.community` y sus entregables existentes:

| Keyword | Entregable | URL de entrega (PDF) | Landing |
|---|---|---|---|
| `SISTEMA` | SISTEMA · Checklist de autorización humana | `https://tijmominzejmm3h6.public.blob.vercel-storage.com/pandoras/keywords/sistema-autorizacion-humana-6aR14ePgCW3HMiJLElhVeICRdGFrDO.pdf` | `https://dash.pandoras.finance/r/pandoras/sistema` |
| `GROWTH` | GROWTH · Plantilla de origen, consentimiento y seguimiento | `https://tijmominzejmm3h6.public.blob.vercel-storage.com/pandoras/keywords/growth-atribucion-consentimiento-joI7ZHvLg5RZ5TB140NGpB4fEvNieH.pdf` | `https://dash.pandoras.finance/r/pandoras/growth` |
| `RWA` | RWA · Checklist de due diligence | `https://tijmominzejmm3h6.public.blob.vercel-storage.com/pandoras/keywords/rwa-due-diligence-GgS8iii16Mh0r6GlmgOU70JjpCNZjY.pdf` | `https://dash.pandoras.finance/r/pandoras/rwa` |
| `FILTRO` | FILTRO · Checklist para calificar oportunidades | `https://tijmominzejmm3h6.public.blob.vercel-storage.com/pandoras/keywords/filtro-calificacion-leads-4gt3ivnU79kGW0UODajoDjJeT87Pz4.pdf` | `https://dash.pandoras.finance/r/pandoras/filtro` |

- Capture de respaldo (si el DM no se puede abrir): `https://dash.pandoras.finance/c/pandoras`
- Comunidad: `https://discord.gg/mAhnd7pXZW`
- DM actual: al comentar la keyword, `matchCommunityKeyword` responde con la plantilla de `dmTemplatesByKeyword` y el PDF del entregable. No requiere configuración nueva.
- UTM por pieza: `?utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-<vertical>-2027-q1&utm_content=pandoras-rNN&utm_term=<vertical>`

## 1. Formatos tendencia a usar (IG/FB 2026–2027)

1. **POV "Si yo tuviera una empresa de X, haría Y"** — primera persona, decisión contraintuitiva, alto guardado/compartido.
2. **"3 señales de que…"** — lista escaneable, retención alta con 3 cortes de 4–6 s.
3. **Contraste "No es X. Es Y."** — reencuadre de creencia, funciona muy bien como hook de 1.5 s.
4. **Checklist / "lo que revisaría antes de firmar"** — guardable; ideal para carrusel y DM keyword.
5. **Detrás del sistema / "así se ve por dentro"** — confianza y prueba de operación (sin datos de clientes).
6. **Historia interactiva** — encuesta/quiz + sticker de enlace; alimenta señal de interés y retargeting.

## 2. Los 8 reels — escenas exactas, voz y preset

Voz: **Orus** para SISTEMA/Growth operativo (M1/M2/Hermes/Macro 1/Micro 1); **Aoede** para Growth/RWA/Filtro (M3/M4/Growth/RWA/Macro 2/R05/R06). Partir de los presets existentes en `src/templates/pandoras/presets/`.

### R07 · 10 mar · GROWTH · "Si yo tuviera una empresa con agencia"
- **Voz:** Orus · **Template:** `PandoraDrawerOS` (base `pandoras-growth.json` + `macro-01`) · **Duración:** 26–28 s · **Keyword:** `GROWTH`
- **Hook:** "Si yo tuviera una empresa con agencia, pediría esto antes de que se vaya."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **SI YO TUVIERA UNA EMPRESA CON AGENCIA** / *pediría esto antes de que se vaya* | — (solo texto + impacto) |
| 1 | 1.5–6 s | **PRIMERO: EL ORIGEN** / *de cada lead y cada conversación* | "Si yo tuviera una empresa con agencia, primero pediría el origen de cada lead y el historial de cada conversación." |
| 2 | 6–12 s | **SEGUNDO: EL CONSENTIMIENTO** / *quién dio permiso, para qué y hasta cuándo* | "Segundo, el consentimiento: quién dio permiso, para qué canal y hasta cuándo." |
| 3 | 12–18 s | **TERCERO: LA SALIDA** / *qué se queda contigo si mañana cambias de proveedor* | "Tercero, la salida: qué se queda contigo si mañana cambias de proveedor." |
| 4 | 18–23 s | **GROWTH** / *base, origen, seguimiento y reglas en tu operación* | "Growth ordena captación, CRM y seguimiento dentro de tu operación, con reglas en servidor y sin promesas de resultados." |
| 5 | 23–28 s | **COMENTA: GROWTH** / *y te mando la plantilla* | "Comenta GROWTH y te mando la plantilla de origen, consentimiento y seguimiento." |

**Caption IG:**
> Si yo tuviera una empresa con agencia, pediría esto antes de que se vaya.
>
> Primero, el origen de cada lead y el historial de cada conversación. Segundo, el consentimiento: quién dio permiso, para qué canal y hasta cuándo. Tercero, la salida: qué se queda contigo si mañana cambias de proveedor.
>
> Growth ordena captación, CRM y seguimiento dentro de tu operación, con reglas en servidor y sin promesas de resultados.
>
> Comenta GROWTH y te mando la plantilla.
>
> #Pandoras #Growth #CRM #Sistemas

### R08 · 12 mar · RWA · "Si yo tuviera un activo real, no lo tokenizaría primero"
- **Voz:** Aoede · **Template:** `PandoraBlueprintOS` (base `pandoras-rwa.json` + `pandoras-rwa-r06`) · **Duración:** 26–30 s · **Keyword:** `RWA`
- **Hook:** "Si yo tuviera un activo real, haría esto antes de pensar en tokenizarlo."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **SI YO TUVIERA UN ACTIVO REAL** / *haría esto antes de tokenizarlo* | — |
| 1 | 1.5–6 s | **PRIMERO: EL EXPEDIENTE** / *qué es, quién es titular, qué documentos lo sustentan* | "Si yo tuviera un activo real, primero abriría el expediente: qué es, quién es titular y qué documentos lo sustentan." |
| 2 | 6–12 s | **DESPUÉS: LOS DERECHOS** / *qué obtiene cada parte y qué no incluye* | "Después revisaría los derechos: qué obtiene cada parte, qué no incluye y bajo qué reglas se decide." |
| 3 | 12–18 s | **ANTES DE ABRIR: LA EVIDENCIA** / *qué falta, quién lo confirma y cómo se sale* | "Antes de abrir cualquier proceso, evidencia y salida: qué falta, quién lo confirma y cómo se sale." |
| 4 | 18–24 s | **RWA** / *expediente, derechos, reglas y evidencia* | "En Pandora's RWA ordenamos expediente, derechos, reglas y evidencia bajo criterios de due diligence, sin promesas de rendimiento." |
| 5 | 24–30 s | **COMENTA: RWA** / *y te mando el checklist* | "Comenta RWA y te mando el checklist de due diligence." |

**Caption IG:**
> Si yo tuviera un activo real, haría esto antes de pensar en tokenizarlo.
>
> Primero abriría el expediente: qué es, quién es titular y qué documentos lo sustentan. Después revisaría los derechos: qué obtiene cada parte, qué no incluye y bajo qué reglas se decide. Antes de abrir cualquier proceso, evidencia y salida: qué falta, quién lo confirma y cómo se sale.
>
> En Pandora's RWA ordenamos expediente, derechos, reglas y evidencia bajo criterios de due diligence, sin promesas de rendimiento.
>
> Comenta RWA y te mando el checklist.
>
> #Pandoras #RWA #DueDiligence #ActivosReales

### R09 · 17 mar · SISTEMA · "3 señales de que tu IA trabaja sin permiso"
- **Voz:** Orus · **Template:** `PandoraDrawerOS` (base `pandoras-sistema.json` + `macro-01`) · **Duración:** 22–26 s · **Keyword:** `SISTEMA`
- **Hook:** "3 señales de que tu 'agente de IA' está tomando decisiones que nadie autorizó."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **3 SEÑALES DE QUE TU IA TRABAJA SIN PERMISO** | — |
| 1 | 1.5–7 s | **1. ENVÍA SIN REVISIÓN** / *correos, pagos o contratos sin aprobación humana* | "Señal uno: envía correos, pagos o contratos sin una aprobación humana antes de ejecutar." |
| 2 | 7–12 s | **2. NO DEJA RASTRO** / *no sabes qué propuso, qué autorizó una persona y qué pasó* | "Señal dos: no deja rastro de qué propuso el agente, qué autorizó una persona y qué ocurrió después." |
| 3 | 12–17 s | **3. NO PUEDE DECIR NO** / *si no tiene límites, no es un agente: es un riesgo* | "Señal tres: no puede decir no. Si el agente no tiene límites, no es un agente: es un riesgo con interfaz." |
| 4 | 17–22 s | **SISTEMA** / *Hermes propone; una persona autoriza* | "En Pandora's el sistema propone, una persona autoriza y las reglas viven en servidor." |
| 5 | 22–26 s | **COMENTA: SISTEMA** / *y te mando el checklist* | "Comenta SISTEMA y te mando el checklist de autorización humana." |

**Caption IG:**
> 3 señales de que tu "agente de IA" está tomando decisiones que nadie autorizó.
>
> Uno: envía correos, pagos o contratos sin aprobación humana. Dos: no deja rastro de qué propuso, qué autorizó una persona y qué pasó. Tres: no puede decir no; si no tiene límites, no es un agente, es un riesgo con interfaz.
>
> En Pandora's el sistema propone, una persona autoriza y las reglas viven en servidor.
>
> Comenta SISTEMA y te mando el checklist de autorización humana.
>
> #Pandoras #IA #Gobernanza #Hermes

### R10 · 19 mar · FILTRO · "3 mensajes que tu equipo contesta y no debería"
- **Voz:** Aoede · **Template:** `PandoraKineticEditorialOS` (base `pandoras-filtro.json` + `m3-b`) · **Duración:** 22–26 s · **Keyword:** `FILTRO`
- **Hook:** "Si tu equipo contesta estos 3 mensajes igual, no tienes filtro: tienes un contestador."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **3 MENSAJES QUE NO DEBERÍAS CONTESTAR IGUAL** | — |
| 1 | 1.5–7 s | **"¿PRECIO?"** / *sin contexto, sin canal, sin origen* | "El primero: un '¿precio?' sin contexto, sin canal y sin origen. Primero se lee la intención." |
| 2 | 7–12 s | **"¿ME MANDAS INFO?"** / *sin decir qué busca ni para cuándo* | "El segundo: '¿me mandas info?'. Un filtro pregunta qué busca, para qué y para cuándo." |
| 3 | 12–17 s | **"¿TIENES WHATSAPP?"** / *el canal no es la intención* | "El tercero: '¿tienes WhatsApp?'. El canal no dice nada de la intención ni del siguiente paso." |
| 4 | 17–22 s | **FILTRO** / *entiende contexto, valida intención y ordena el siguiente paso* | "Un filtro no contesta por contestar: entiende contexto, valida intención y ordena el siguiente paso, con reglas en servidor." |
| 5 | 22–26 s | **COMENTA: FILTRO** / *y te mando el checklist* | "Comenta FILTRO y te mando el checklist para calificar oportunidades." |

**Caption IG:**
> Si tu equipo contesta estos 3 mensajes igual, no tienes filtro: tienes un contestador.
>
> Uno: un "¿precio?" sin contexto, sin canal y sin origen. Dos: un "¿me mandas info?" sin decir qué busca ni para cuándo. Tres: "¿tienes WhatsApp?"; el canal no es la intención.
>
> Un filtro entiende contexto, valida intención y ordena el siguiente paso con reglas en servidor, sin prometer cierres automáticos.
>
> Comenta FILTRO y te mando el checklist.
>
> #Pandoras #Growth #Filtro #CRM

### R11 · 24 mar · GROWTH · "Lo que nadie te dice cuando cambias de CRM"
- **Voz:** Aoede · **Template:** `PandoraKineticEditorialOS` (base `pandoras-growth-r05.json`) · **Duración:** 22–26 s · **Keyword:** `GROWTH`
- **Hook:** "No pierdes el CRM cuando lo cambias. Pierdes el origen de tus leads."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **NO PIERDES EL CRM** / *pierdes el origen de tus leads* | — |
| 1 | 1.5–7 s | **CAMBIAS DE HERRAMIENTA** / *y el historial se queda en la anterior* | "Cuando cambias de CRM no pierdes la herramienta: pierdes el historial, el origen y el último acuerdo." |
| 2 | 7–13 s | **OTRA VEZ DESDE CERO** / *otra campaña, otro reporte, otra hoja* | "Y empiezas otra vez desde cero: otra campaña, otro reporte, otra hoja que nadie actualiza." |
| 3 | 13–18 s | **TU OPERACIÓN** / *origen, consentimiento, pipeline y seguimiento con reglas* | "Growth mantiene origen, consentimiento, pipeline y seguimiento dentro de tu operación, con reglas en servidor." |
| 4 | 18–22 s | **GROWTH** / *sin promesas de resultado* | "Sin promesas de resultado: orden, trazabilidad y un siguiente paso visible." |
| 5 | 22–26 s | **COMENTA: GROWTH** / *y te mando la plantilla* | "Comenta GROWTH y te mando la plantilla de seguimiento." |

**Caption IG:**
> No pierdes el CRM cuando lo cambias. Pierdes el origen de tus leads.
>
> Cuando cambias de herramienta pierdes el historial, el origen y el último acuerdo; y empiezas otra vez desde cero. Growth mantiene origen, consentimiento, pipeline y seguimiento dentro de tu operación, con reglas en servidor y sin promesas de resultado.
>
> Comenta GROWTH y te mando la plantilla de seguimiento.
>
> #Pandoras #Growth #CRM #Operacion

### R12 · 26 mar · RWA · "4 preguntas que tu abogado debe poder contestar"
- **Voz:** Aoede · **Template:** `PandoraBlueprintOS` (base `pandoras-rwa.json`) · **Duración:** 24–28 s · **Keyword:** `RWA`
- **Hook:** "Si tu abogado no puede contestar estas 4 preguntas, el acuerdo no está listo."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **4 PREGUNTAS ANTES DE FIRMAR** / *si tu abogado no las contesta, no está listo* | — |
| 1 | 1.5–7 s | **1. ¿QUÉ DERECHO COMPRAS?** / *y qué no incluye* | "Uno: qué derecho compras exactamente y qué no incluye." |
| 2 | 7–12 s | **2. ¿QUIÉN DECIDE LOS CAMBIOS?** / *con qué mayoría y por escrito* | "Dos: quién decide los cambios, con qué mayoría y dónde está escrito." |
| 3 | 12–18 s | **3. ¿CÓMO SE SALE?** / *plazos, avisos y condiciones* | "Tres: cómo se sale, con qué plazos, avisos y condiciones." |
| 4 | 18–23 s | **4. ¿QUÉ FALTA POR CONFIRMAR?** / *y quién lo confirma* | "Cuatro: qué falta por confirmar y quién lo confirma." |
| 5 | 23–28 s | **COMENTA: RWA** / *y te mando el checklist* | "Comenta RWA y te mando el checklist de due diligence." |

**Caption IG:**
> Si tu abogado no puede contestar estas 4 preguntas, el acuerdo no está listo.
>
> Qué derecho compras exactamente y qué no incluye; quién decide los cambios, con qué mayoría y dónde está escrito; cómo se sale, con qué plazos, avisos y condiciones; y qué falta por confirmar y quién lo confirma.
>
> En Pandora's RWA el expediente, los derechos, las reglas y la evidencia se revisan antes de abrir cualquier proceso.
>
> Comenta RWA y te mando el checklist.
>
> #Pandoras #RWA #DueDiligence #ActivosReales

### R13 · 31 mar · SISTEMA · "El día que tu agente diga 'no' también es producto"
- **Voz:** Orus · **Template:** `PandoraDrawerOS` (base `pandoras-sistema.json`) · **Duración:** 22–26 s · **Keyword:** `SISTEMA`
- **Hook:** "Si tu agente no puede decir 'no', no es un agente: es un riesgo con interfaz."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **SI TU AGENTE NO PUEDE DECIR NO** / *no es un agente: es un riesgo con interfaz* | — |
| 1 | 1.5–7 s | **UN BUEN AGENTE PREGUNTA** / *cuando falta contexto o permiso* | "Un buen agente pregunta cuando falta contexto o permiso; no inventa y no ejecuta a ciegas." |
| 2 | 7–13 s | **LOS LÍMITES SON PARTE DEL PRODUCTO** / *qué no hace y quién autoriza* | "Los límites son parte del producto: qué no hace, qué prepara y quién autoriza cada paso sensible." |
| 3 | 13–18 s | **HERMES** / *propone, ordena y registra; la persona decide* | "Hermes propone, ordena y registra. La persona decide y autoriza." |
| 4 | 18–22 s | **SISTEMA** / *reglas en servidor, no en el prompt* | "Reglas en servidor, no en la buena voluntad del prompt." |
| 5 | 22–26 s | **COMENTA: SISTEMA** / *y te mando el checklist* | "Comenta SISTEMA y te mando el checklist de autorización humana." |

**Caption IG:**
> Si tu agente no puede decir "no", no es un agente: es un riesgo con interfaz.
>
> Un buen agente pregunta cuando falta contexto o permiso; no inventa y no ejecuta a ciegas. Los límites son parte del producto: qué no hace, qué prepara y quién autoriza cada paso sensible. Hermes propone, ordena y registra; la persona decide y autoriza.
>
> Comenta SISTEMA y te mando el checklist.
>
> #Pandoras #IA #Hermes #Gobernanza

### R14 · 2 abr · FILTRO · "Lo que un buen filtro descarta también se documenta"
- **Voz:** Aoede · **Template:** `PandoraKineticEditorialOS` (base `pandoras-filtro.json`) · **Duración:** 22–26 s · **Keyword:** `FILTRO`
- **Hook:** "Un filtro no es el que contesta más rápido. Es el que sabe qué descartar con motivo."

| # | Tiempo | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **UN FILTRO NO ES EL QUE CONTESTA MÁS RÁPIDO** / *es el que sabe qué descartar con motivo* | — |
| 1 | 1.5–7 s | **NO TODO MENSAJE ES UNA OPORTUNIDAD** / *primero se lee la intención* | "No todo mensaje es una oportunidad: primero se lee la intención y el contexto." |
| 2 | 7–13 s | **DESCARTAR TAMBIÉN DEJA REGISTRO** / *motivo, fecha y siguiente paso* | "Descartar también deja registro: motivo, fecha y si hay un siguiente paso posible." |
| 3 | 13–18 s | **FILTRO** / *reglas en servidor y seguimiento con origen visible* | "Filtro aplica reglas en servidor y deja el seguimiento con origen visible, sin prometer cierres automáticos." |
| 4 | 18–22 s | **MENOS RUIDO** / *más claridad para decidir* | "Menos ruido, más claridad para decidir." |
| 5 | 22–26 s | **COMENTA: FILTRO** / *y te mando el checklist* | "Comenta FILTRO y te mando el checklist." |

**Caption IG:**
> Un filtro no es el que contesta más rápido. Es el que sabe qué descartar con motivo.
>
> No todo mensaje es una oportunidad: primero se lee la intención y el contexto. Descartar también deja registro: motivo, fecha y si hay siguiente paso. Filtro aplica reglas en servidor y deja el seguimiento con origen visible, sin prometer cierres automáticos.
>
> Comenta FILTRO y te mando el checklist.
>
> #Pandoras #Growth #Filtro #CRM

## 3. Historias IG (6) — interacción + enlace

Formato 1080×1920, 1 idea por historia; usar encuesta/quiz o sticker de enlace. Programar 12:00 CDMX.

| # | Fecha | Texto principal | Interacción | Objetivo |
|---|---|---|---|---|
| S31 | 11 mar | "¿Tu agencia se va mañana y te llevas tus datos?" | Encuesta: SÍ / NO | Señal de dolor → R07 |
| S32 | 13 mar | "¿Tokenizarías un activo con el expediente incompleto?" | Encuesta: SÍ / NO | Señal RWA → R08 |
| S33 | 18 mar | "¿Tu agente de IA puede enviar un pago sin que nadie autorice?" | Quiz: SÍ / NO / NO SÉ | Señal SISTEMA → R09 |
| S34 | 20 mar | "¿Cuál de estos 3 mensajes contestarías igual?" | Encuesta A/B/C | Señal FILTRO → R10 |
| S35 | 1 abr | "¿Cuántos CRM has cambiado en 3 años?" | Encuesta: 0 / 1 / 2+ | Señal GROWTH → R11 |
| S36 | 3 abr | "¿Quién responde si tu agente se equivoca?" | Quiz + sticker enlace a `/r/pandoras/sistema` | Señal SISTEMA → R13 |

## 4. Carrusel FB/LinkedIn (8 slides) — "7 preguntas antes de cambiar de CRM" (producido)

> **Adaptado a lo producido (30 dic 2026):** 8 PNG 1080×1350 en Blob (`pandoras/carousels/2027-03/crm-7preguntas/`): portada + 6 preguntas + cierre. La portada conserva el título producido "7 preguntas antes de cambiar de CRM"; el cuerpo tiene 6 preguntas (PREGUNTA 01–06).

Formato 1080×1350; portada + 6 preguntas + cierre con link (FB/LinkedIn no tienen auto-DM).
1. Portada: **7 preguntas antes de cambiar de CRM** / *para no perder el origen de tus leads*
2. ¿Sabes de qué campaña o conversación vino cada lead?
3. ¿El consentimiento está registrado por canal y fecha?
4. ¿Quién es el dueño del siguiente paso de cada oportunidad?
5. ¿El historial vive en tu empresa o en la cuenta del proveedor?
6. ¿Puedes exportar origen, conversaciones y seguimiento?
7. ¿Qué regla de calificación aplica hoy y quién la aprobó?
8. Cierre: **Ordena tu operación con Growth** → `https://dash.pandoras.finance/r/pandoras/growth?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-growth-2027-q1&utm_content=pandoras-carrusel-crm&utm_term=growth`

## 5. Entrega, seguimiento y embudo

### Flujo de entrega al comentar la keyword
1. Comentario con `SISTEMA` / `GROWTH` / `RWA` / `FILTRO` → webhook IG (`instagram.ts`) detecta keyword y responde por DM con la plantilla del entregable + PDF + `captureUrl`.
2. Si el usuario no abre el DM: seguimiento a las 24 h por DM con una pregunta de contexto (no otro link).
3. Si abre el PDF y deja correo en `/c/pandoras`: entra a secuencia de 3 correos (día 0 entrega, día 2 caso de uso, día 5 invitación a revisión/sesión).
4. Señal de alta intención: responde por DM con un caso concreto o pide sesión → etiqueta `HIGH_INTENT` en CRM y asignar responsable.
5. Cierre: sesión de revisión (Deal Room / RWA review) o demo Growth/Hermes; nunca automatizar pagos ni compromisos.

### Seguimiento operativo (checklist)
- Día 1: verificar que el DM salió (2xx real) y que el PDF responde 200; si falla, reintento manual desde Hub.
- Día 2: revisar respuestas; etiquetar `dolor`, `vertical`, `origen`.
- Día 3–5: seguimiento humano solo a quienes interactuaron (respuesta/click/correo); máximo 2 toques.
- Día 7: revisar métricas por pieza y decidir siguiente hook (ver §6).

### Embudo y métricas
```
Reel/Historia
  → Alcance / vistas / retención 3s
  → Guardados + compartidos + comentarios
  → Comentario con keyword / DM
  → Landing /r/pandoras/<keyword> (UTM content=pandoras-rNN)
  → PDF descargado / captura de correo
  → Sesión / revisión
  → Oportunidad / cliente
```

| Etapa | Métrica | Fuente | Meta operativa inicial |
|---|---|---|---|
| Gancho | Retención 3 s / hook rate | IG/FB metrics (`content_metrics`) | ≥ 70 % retención 3 s |
| Valor | Saves/reach + shares/reach | `content_metrics` | ≥ 1.5 % saves; ≥ 1 % shares |
| Conversación | Comentarios con keyword / reach | DM log (`social_dm_log`) + comentarios | ≥ 0.5 % |
| Entrega | DMs entregados 2xx / DMs intentados | `social_dm_log` / IG | ≥ 95 % 2xx |
| Landing | Clics / vistas landing | UTM + analytics | ≥ 25 % de DMs |
| Captura | Correos / vistas landing | marketing leads + `/c/pandoras` | ≥ 20 % |
| Negocio | Sesiones / oportunidades | CRM / portal | seguimiento semanal |

**Revisión semanal (lunes):**
- Por pieza: retención 3 s, saves, shares, comentarios keyword, DMs, clics a landing.
- Regla: si el hook no retiene ≥ 70 % a 3 s, reescribir hook para la siguiente pieza; si la landing no convierte ≥ 20 %, revisar oferta/CTA antes de producir más.
- Reutilizar como anuncio/boost solo piezas con saves ≥ 1.5 % y DMs ≥ 0.5 % (sin cambiar promesas).

## 6. Producción en ReelsStudio (checklist exacto)

- 8 reels verticales 1080×1920 · 30 fps · 22–30 s. Copiar preset base indicado en cada pieza, cambiar textos/keyword/audioFile y voz.
- Locución: `bun run scripts/tts-gemini.ts "<guion>" public/audio/pandoras/<slug>.mp3 <Orus|Aoede>` (o `generate-tanda1-audio.ts` para lotes).
- Cama: `public/audio/music/bed-pandoras.mp3` a −30 dB; normalizar `loudnorm=I=-16:TP=-2:LRA=11`, `alimiter=0.85`; exportar a `out/pandoras/mixed/`.
- Safe zones y `bun run check` antes de publicar. Captions IG/FB anteriores; no agregar cifras ni promesas.
- Subir a Blob y registrar en `content_publications` con keyword/UTM; historias y carrusel en `content_calendar_items`/`content_publications` según canal.
