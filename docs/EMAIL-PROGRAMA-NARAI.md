# Programa de email de S'Narai (12 meses sin cargar contenido)

Preparado el 6 dic 2026. Nada enviado, nada desplegado.

Contenido listo para conectar al runner. La lógica vive en
`packages/shared/src/email-engine/templates/narai/program.ts`.

---

## 1. Reglas del programa

```text
cadencia     un correo cada 3–15 días según el tramo; nunca dos en la misma semana
ventana      09:00–19:00 CDMX
límite       12 correos en la secuencia base + 6 cartas mensuales
parada       responde · pide baja · pasa a WhatsApp · firma · 45 días sin abrir
baja         enlace en todos, un clic
datos        sólo lo que la persona dio; nada comprado
```

## 2. Secuencia base (12 correos, 4 meses)

| # | Día | Asunto | Ángulo | Reusa |
|---|---|---|---|---|
| 1 | 0 | El documento, como pediste | entrega sin venta | papel + sello |
| 2 | 3 | Cómo se lee un Título en 6 puntos | educativo | carrusel C2 |
| 3 | 7 | El año de un titular | calendario | carrusel C3 |
| 4 | 14 | Cuatro niveles, cuatro calendarios | niveles | C4 |
| 5 | 21 | Quién opera el edificio | equipo | pieza 08 |
| 6 | 30 | El edificio en una hoja | plano | C5 |
| 7 | 45 | Bucerías no tiene temporada baja | lugar | pieza 09 |
| 8 | 60 | ¿Esto es una renta disfrazada? | objeción | pieza 13 |
| 9 | 75 | El mito del departamento vacío | mito/dato | pieza 18 |
| 10 | 90 | ¿Y si algún día quiero salir? | salida | pieza 19 |
| 11 | 105 | Cómo se decide, sin prisa | checklist | nuevo |
| 12 | 120 | ¿Te llamo esta semana? | handoff | nuevo |

Después del 12: **cartas mensuales** (mes 5 a 10), un tema por mes, sin
duplicar los anteriores.

## 3. Disparadores (por acción, no por calendario)

| ID | Se dispara cuando | Qué manda | Límite |
|---|---|---|---|
| `TRG_DOC` | comenta SNARAI o pide el documento | el documento + qué es | inmediato, 1 vez |
| `TRG_PLANO` | pide el plano | plano + cómo se lee | inmediato, 1 vez |
| `TRG_PRECIO` | pregunta precio | “no publicamos precio; se revisa con el equipo” + enlace | 1 vez por conversación |
| `TRG_VISITA` | tras una llamada o visita | resumen de lo hablado + siguiente paso | 24 h, 1 vez |
| `TRG_INACTIVO` | 45 días sin abrir | una sola pregunta: “¿sigue en pie?” | 1 sola vez |
| `TRG_FIRMA` | firma | bienvenida operativa: calendario, contacto, qué sigue | inmediato |

Un disparador **cancela** el siguiente paso de la secuencia base si coinciden en
la misma semana.

## 4. Noticias y especiales (aparte)

| ID | Cuándo | Qué |
|---|---|---|
| `NEW_ETAPA` | se abre una etapa o nivel nuevo | qué cambia y a quién afecta |
| `NEW_EVENTO` | evento en el proyecto | invitación con fecha y cupo |
| `NEW_TEMPORADA` | cambio de temporada | qué meses quedan y cómo se reservan |
| `NEW_CIERRE` | cierre de año | resumen + calendario del año siguiente |

Se envían **sólo a quien ya está en la lista** y cuentan contra el límite
semanal.

## 5. Cómo se mide

| Momento | Qué |
|---|---|
| apertura | a las 24 h |
| clic | a las 24 h |
| respuesta | continua |
| baja | continua |
| lead creado | 72 h |

Umbrales: si una carta baja de 25 % de apertura, se cambia el asunto, no el tema.
Si la baja pasa de 1 % en un envío, se detiene el programa y se revisa.

## 6. En el portal

| Vista | Dónde |
|---|---|
| Programa y próximos envíos | **Growth OS** → organización → Email |
| Estado por contacto (en secuencia, detenido, baja) | **Growth OS** |
| Alta y baja de la lista | **portal del tenant** |
| Plantillas y vista previa | ambos |

## 7. Lo que falta para que salga

1. Tablas `email_consents` y `email_sends`.
2. Runner (cron cada 15 min) que lea el programa y los disparadores.
3. Endpoint de baja con token firmado.
4. Dominio de envío verificado en Resend para S'Narai.
5. Las cuatro plantillas visuales (`NaraiDoc`, `NaraiHowToRead`, `NaraiYear`, `NaraiCall`).

Sin los cinco, esto es contenido listo, no flujo.
