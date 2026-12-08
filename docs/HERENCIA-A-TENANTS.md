# Herencia a tenants: decisiones y pendientes

Actualizado el 8 dic 2026. Todo lo que falta para que un segundo tenant use el
motor sin que escribamos código por él. **Sin deploy.**

---

## 0. La regla que ordena todo

```text
ausencia de configuración  →  comportamiento seguro por defecto
dato de un tenant          →  nunca visible desde otro
pantalla                   →  presenta, no autoriza
```

Si un tenant nuevo no configura nada, debe quedar **sin autonomía, sin remitente
propio, sin temas y sin correos**. Nada se rellena por optimismo.

## 1. Contenido

| Punto | Estado | Decisión pendiente |
|---|---|---|
| `content_publications.canonical_org_id` | **inconsistente**: el contenido de S'Narai vive bajo `'pandoras'` | migrar las filas a `'snarai'` o declarar que S'Narai es una marca de Pandora's |
| Cadencia y ventana por tenant | `content_settings` existe (`timezone`, `publish_hour`, `reels_per_week`), el cron **no las lee** | leerlas antes de heredar |
| Aprobación por tenant | `/admin/content` es de plataforma | bandeja filtrada por organización y rol |
| Banco de temas | **sólo S'Narai** (`topicsFor` devuelve vacío para otros) | pasar el banco a dato del tenant y que Hermes proponga temas en el portal |
| Generador | funciona por tenant, pero sin banco no genera | decidir si el tenant escribe sus tesis o las aprueba de una propuesta |

## 2. Mensajes

| Punto | Estado |
|---|---|
| Plantillas por tenant (`tenantRuntimeConfig.messages`) | **hecho** |
| Pantalla con sugerencias | **hecho** (variantes deterministas) |
| Sugerencia generada desde `hermes_knowledge` | pendiente; documentado en `MOTOR-DE-CONTENIDO-Y-MENSAJES.md` |
| Edición por el OWNER del portal | hoy basta con sesión de portal; falta permiso fino |

## 3. Correo

| Nivel | Estado | Falta |
|---|---|---|
| A · alias sobre dominio de plataforma | **hecho** (`emailIdentity`) | nada |
| B · subdominio por tenant | diseñado | tabla `tenant_email_domains`, verificación DNS, estado `PENDING/VERIFIED` |
| C · dominio propio | diseñado | mismo mecanismo + autorización de SUPER_ADMIN |

Regla: sin fila `VERIFIED`, el envío cae al remitente de plataforma y se marca
`NOT_CONFIGURED`. Nunca se envía "como si" estuviera verificado.

## 4. Autonomía

| Punto | Estado |
|---|---|
| `autonomy.preset` con default `strict` | **hecho** |
| Interruptor en Governance Center + auditoría | **hecho** |
| Lectura en el portal del tenant | **hecho** |
| OWNER del portal con autoridad para cambiarla | pendiente |
| Piso de plataforma (pagos, dominios, identidades) | pendiente |
| Flujo de solicitud tenant → operador | pendiente |
| Siembra explícita al provisionar | pendiente |

## 5. WhatsApp

| Punto | Estado |
|---|---|
| Número, token y secreto por tenant | **hecho** |
| Plantillas por tenant | **hecho** |
| Conversaciones separadas por organización | **hecho** |
| Bandeja de conversación | **hecho, sólo lectura** |
| Métricas de respuesta | **hecho** (mediana de primera respuesta) |
| Permisos de bandeja por rol | pendiente |
| Aislamiento de adjuntos entre tenants | pendiente |
| Broadcasting | **no se construye** (opt-in + plantillas + riesgo de número) |

## 6. Canales no heredables

```text
X          una sola cuenta para todo el ecosistema (@pandorasfinance)
Discord    requiere servidor y bot por tenant (hoy hay uno)
```

Si un tenant necesita su propia cuenta de X, es un alta nueva con su API key y su
propio OAuth; no se hereda nada de la cuenta actual.

## 7. Prospección

| Punto | Estado |
|---|---|
| `nexus_prospects.canonical_org_id` | **hecho** |
| Worker y dedupe | **hecho**, pero **no programado** en `vercel.json` |
| Spec por tenant | falta; hoy el spec lo define el operador |
| Bandeja de aprobación | falta pantalla (las APIs existen) |
| Búsqueda abierta | falta llave de Brave o SearXNG en el Mini |

## 8. Web3

| Punto | Estado |
|---|---|
| Credencial de visitante off-chain | implementada, **tabla inexistente** en la base |
| Colecciones y emisiones por tenant | existen (`tenant_nft_collections`, `tenant_nft_issuances`) |
| Cache de ownership | vacío |
| Tablas del kernel (`protocol_instances`) | **no existen** en esta base |

## 9. Orden recomendado cuando toque heredar

```text
1. migrar el contenido a su organización real            (prerequisito de todo)
2. leer cadencia y ventana de content_settings
3. banco de temas como dato + sugerencia en el portal
4. bandeja de aprobación por tenant
5. autonomía: OWNER, piso de plataforma, solicitud
6. correo nivel B (subdominio)
7. bandeja de WhatsApp con permisos y adjuntos aislados
8. prospección programada + spec por tenant
```

Ninguno de esos pasos requiere reescribir el motor: todos son configuración,
permisos o una tabla nueva. Esa es la prueba de que el diseño quedó bien.
