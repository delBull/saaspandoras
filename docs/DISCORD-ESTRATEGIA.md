# Discord: estrategia de comunidad

Preparado el 7 dic 2026. **Nada ejecutado.** Esto es el plan, no la implementación.

---

## 0. Lo que ya existe (y cambia el punto de partida)

No se empieza de cero. El repo ya tiene:

| Pieza | Dónde | Estado |
|---|---|---|
| Bot y gateway | `apps/discord-gateway` | comando `!link-wallet` |
| OAuth de Discord | `/api/v1/discord/oauth/{start,callback}` | wired |
| Verificación por firma de wallet | `/admin/discord-verify` + `/api/v1/discord/link` | con anti-replay |
| Roles por membresía | `lib/discord/roles.ts` + `membership.ts` | EXPLORER · RESIDENT · RIVIERA · INSTITUTIONAL · MEMBER · VERIFIED |
| Alta de lead al verificar | `upsertDiscordLead` | **escribe en Growth** |
| Webhooks | alerts · applications · changelog · payments · academy | configurados |
| Auditoría | `SecurityAuditLogger` | wired |

Es decir: **el embudo Discord → lead → CRM ya está construido**. Lo que falta es la comunidad, no la plomería.

## 1. Para qué existe el servidor

No es un canal de anuncios. Es el lugar donde alguien que ya se interesó **puede
preguntar sin comprometerse** y donde el equipo detecta intención de compra.

```text
ve un reel o un post en X
  → entra al servidor
  → verifica wallet o correo
  → lee, pregunta, ve el plano
  → el equipo detecta intención
  → conversación privada (DM/WhatsApp)
  → lead en el CRM
```

Regla: **el servidor no vende**. Clasifica, informa y deriva. La venta ocurre en
privado, como en IG.

## 2. Arquitectura de canales

Pocos canales, cada uno con una función. Un servidor con 20 canales vacíos se ve
muerto; con 7 y actividad, se ve vivo.

```text
#bienvenida        reglas + cómo verificar + qué hay aquí
#anuncios          sólo lectura: piezas nuevas, hitos, avisos
#el-proyecto       dudas del producto (Título, niveles, calendario)
#el-lugar          Bucerías, costa, temporada, fotos
#documentos        el plano y el contrato tipo, con enlace firmado
#off-topic         conversación libre, moderada
#soporte           problemas de acceso o de portal
```

Voz: staff en `#soporte`, tono humano en el resto. Nunca lenguaje de venta.

## 3. Roles y puertas

Los roles ya existen; la puerta que importa es la primera.

| Rol | Cómo se obtiene | Qué desbloquea |
|---|---|---|
| `VERIFIED` | wallet firmada o correo validado | ver `#documentos` y escribir |
| `EXPLORER` | membresía declarada | canal de niveles |
| `RESIDENT` · `RIVIERA` · `INSTITUTIONAL` | membresía verificada por el equipo | canales de propietario |
| `MEMBER` | cualquiera | lectura |

Sin verificación: lectura de `#bienvenida`, `#anuncios`, `#el-proyecto`.
Todo lo demás se abre al verificar. Eso filtra bots y obliga a un paso mínimo.

## 4. Onboarding automatizado (lo que hace el bot)

```text
entra
  → DM de bienvenida con el enlace de verificación (1 mensaje, no 5)
  → si no verifica en 24 h: un recordatorio, y nada más
  → al verificar: rol VERIFIED + mensaje con 3 preguntas frecuentes
  → si escribe en #el-proyecto: el bot responde con el enlace al plano
  → si pide precio: respuesta honesta + derivación a privado
```

Reglas del bot:

1. **Máximo un DM proactivo.** Nunca campañas por DM.
2. **Ninguna respuesta inventada**: el bot sólo responde con contenido aprobado.
3. **Deriva a humano** en cuanto hay intención: precio, visita, contrato.
4. **Silencio** si el usuario no interactúa: no se le persigue.

## 5. Ritmo de contenido (semanal, sostenible)

| Día | Qué | Quién |
|---|---|---|
| Lunes | pieza de la semana (reusa IG/X) | automático |
| Miércoles | pregunta abierta en `#el-proyecto` | staff, 10 min |
| Viernes | foto o dato del lugar | automático |
| Último viernes | sesión de preguntas (30 min) | humano, 1 h/mes |

El contenido no se escribe para Discord: **se redistribuye** lo de IG y X. Eso
mantiene el servidor vivo sin crear un tercer calendario.

## 6. Automatización vs humano

### Se automatiza (ahora)

| Tarea | Cómo |
|---|---|
| Bienvenida y verificación | bot (ya existe el flujo) |
| Asignación de roles | `syncMemberRoles` (existe) |
| Alta de lead | `upsertDiscordLead` (existe) |
| Redistribución de IG/X | webhook desde el publicador |
| Respuestas frecuentes | bot con contenido aprobado |
| Registro de actividad | eventos del gateway |
| Anti-spam básico | rate limit + cuentas nuevas sin verificar |

### Necesita humano (y por qué)

| Tarea | Por qué no se automatiza |
|---|---|
| Moderación de conflicto | requiere criterio y responsabilidad |
| Sesión de preguntas | la confianza no se automatiza |
| Cierre de conversación | es venta, y va en privado |
| Aprobación de contenido | gobierna la marca |

### Contratación: cuándo sí

No ahora. Disparadores concretos:

```text
1. más de 300 miembros activos  → moderador part-time (10 h/semana)
2. más de 20 conversaciones/semana → community manager (20 h/semana)
3. más de 2 sesiones al mes      → host dedicado
```

Antes de esos números, automatización + 1 hora semanal del equipo alcanza.

## 7. Moderación

- Reglas escritas en `#bienvenida`, tres líneas, sin letra chica.
- Silencio temporal automático por spam; expulsión sólo con decisión humana.
- Registro de cada acción en auditoría (ya existe `SecurityAuditLogger`).
- Un solo dueño de la decisión: si hay duda, decide la persona de guardia.

## 8. Medición

| Señal | Qué dice |
|---|---|
| miembros verificados / entradas | calidad del gancho, no volumen |
| activación 24 h | si el onboarding funciona |
| retención a 7 y 30 días | si la comunidad tiene razón de existir |
| conversaciones con intención | valor real |
| leads creados en Growth | conversión a negocio |

Umbral: si la retención a 30 días baja de 20 %, el problema es el contenido, no
el bot.

## 9. Fases

| Fase | Qué | Esfuerzo |
|---|---|---|
| 1 | Servidor con 7 canales, roles y onboarding | 1 semana |
| 2 | Redistribución automática de IG/X | 2 días |
| 3 | Respuestas del bot con contenido aprobado | 3 días |
| 4 | Medición y panel en Growth | 3 días |
| 5 | Sesión mensual de preguntas | 1 h/mes |

## 10. Multi-tenant

Igual que en X: **un servidor por tenant, o un servidor con categoría por
tenant**. La primera opción aísla mejor; la segunda es más barata de operar.

Recomendación: un servidor por tenant cuando haya comunidad real; mientras
tanto, un solo servidor con canales por proyecto.

Lo que se hereda: el flujo de verificación, los roles, el alta de lead, la
redistribución y el panel. Lo que no: el contenido y la marca.

---

## 11. Curaduría ejecutada (7 dic 2026)

Inventario real antes: **21 canales, 50 miembros**, mezcla de comunidad cripto
vieja (memes, multilingüe) y canales de S'Narai casi vacíos.

### Estructura final

```text
pandoras-system        equipo                       (privado)
INICIO                 bienvenida · reglas
The Birth              off-topic
ARCHIVO                archivo-frances · archivo-chino
S'NARAI                anuncios · el-proyecto · preguntas · el-lugar · soporte
S'NARAI · TITULARES    documentos · miembros-due-diligence
```

### Cambios aplicados

| Acción | Detalle |
|---|---|
| Renombrados | welcome→bienvenida · rules→reglas · memes→off-topic · pandoras-colaboradores→equipo · s-narai-anuncios→anuncios · s-narai-la-oportunidad→el-proyecto · s-narai-preguntas→preguntas · miembros-documentos→documentos · french→archivo-frances · chinese→archivo-chino |
| Categorías | Start Here→INICIO · Multilingual→ARCHIVO · S'NARAI · MIEMBROS→S'NARAI · TITULARES |
| Eliminados (vacíos) | español (0) · s-narai-avance (0) · s-narai-amas (0) · miembros-visitas (0) |
| Creados | el-lugar · soporte |

### Pendiente por permisos

Dos categorías **no se pudieron renombrar** (Discord devuelve 403): `pandoras-system`
y `The Birth`. El bot administra el resto, así que esas dos tienen un permiso que
lo excluye. Se resuelve dando *Gestionar canales* al bot en esas categorías, o
renombrándolas a mano: `SISTEMA` y `PANDORA'S`.

### Lo que falta para abrir

1. **Permisos por canal**: `documentos` y `due-diligence` sólo para TITULARES;
   `anuncios` sólo lectura; el resto visible tras verificar.
2. **Texto de bienvenida y reglas** en los dos canales de INICIO.
3. **Onboarding del bot**: DM único con enlace de verificación, recordatorio a 24 h.
4. **Redistribución** de IG/X a `anuncios`.

## 12. Permisos aplicados (7 dic)

Con `PUT /channels/{id}/permissions/{roleId}` (modifica un rol, no pisa el resto):

| Canal | @everyone | Roles con acceso |
|---|---|---|
| `#documentos` | sin ver | Explorer · Residente · Riviera · Institucional |
| `#miembros-due-diligence` | sin ver | Riviera · Institucional |
| `#anuncios` | puede ver, **no escribir** | — |
| `#equipo` | sin ver | staff |

Máscaras usadas: `VIEW_CHANNEL=1024`, `SEND_MESSAGES=2048`, `READ_MESSAGE_HISTORY=65536`
(suma `66560` para ver + leer historial).

### Bloqueo conocido

El bot puede **administrar canales** pero no **escribir mensajes** (Discord
devuelve 403 al publicar bienvenida y reglas). Falta el permiso *Enviar mensajes*
en el rol `Hermes`.

### Avisos automáticos

Los publicadores avisan en `#anuncios` por **webhook** (`DISCORD_WEBHOOK_NARAI_BUCERIAS`),
no por el bot: el webhook no depende de permisos de servidor.

### Onboarding

El gateway corre en Railway (`Discord Bot`) y responde `!link-wallet`. Falta el
manejador de `guildMemberAdd` para el DM de bienvenida con el enlace de
verificación; hoy el usuario tiene que escribir el comando.

## 13. Cómo sabemos quién entra y de dónde viene

Hoy hay un solo proyecto abierto, así que el riesgo de confusión es bajo. La
arquitectura tiene que aguantar cuando haya cinco.

### 13.1 Tres preguntas distintas

```text
¿quién es?        identidad   → wallet o correo verificado
¿de dónde viene?  origen      → invitación, campaña, canal
¿de qué proyecto? pertenencia → rol que obtiene al verificar
```

No se responden con la misma pieza. Mezclarlas es lo que hace que un servidor
con varios proyectos se vuelva un caos.

### 13.2 Origen: una invitación por fuente

Cada campaña usa su propio enlace de invitación:

```text
discord.gg/<code>  ig-reels
discord.gg/<code>  x-posts
discord.gg/<code>  web
discord.gg/<code>  evento-bucerias
discord.gg/<code>  equipo
```

Al entrar, el bot compara los usos de las invitaciones antes y después del
evento y sabe por cuál vino. Es la única atribución fiable en Discord: no hay
evento de "invitación usada", se calcula por diferencia.

Alternativa cuando no hay enlace (alguien pega la URL a mano): el DM de
bienvenida puede preguntar una vez, con tres botones.

### 13.3 Pertenencia: la da la verificación, no el origen

```text
entra            → rol @everyone (visitante)
verifica wallet  → "S'Narai · Acceso verificado"
membresía        → "S'Narai · Residente", "· Riviera", "· Institucional"
```

El proyecto sale del **rol**, no de la invitación. Así, quien entró por un post
de X y resultó ser residente de S'Narai queda donde corresponde.

### 13.4 Qué se guarda del lead

```text
discord_user_id
wallet           (si verificó)
role             (nivel alcanzado)
source           (invitación: ig-reels, x-posts, web…)
projectSlug      (del rol verificado)
joinedAt
```

Eso es lo que viaja a Growth. Con `source` y `projectSlug` se puede responder
"¿de dónde vinieron los residentes?" sin adivinar.

### 13.5 Cuando haya más proyectos bajo la umbrella

```text
S'NARAI              categoría + 5 roles propios
<otro proyecto>      categoría + 5 roles propios
PANDORA'S            lo institucional, común a todos
```

Reglas:

1. Los roles se nombran `<Proyecto> · <Nivel>` — ya es el patrón actual.
2. Un proyecto nuevo no crea servidor: crea categoría y roles.
3. Si un proyecto crece y necesita privacidad, se separa a su propio servidor
   **reusando el mismo flujo** (verificación, roles, DM, avisos).
4. El `@everyone` nunca ve documentos: eso siempre es por rol de proyecto.

### 13.6 Lo que falta implementar

| Pieza | Estado |
|---|---|
| Invitaciones por fuente | por crear (5 enlaces) |
| Atribución por diferencia de usos | por implementar en el gateway |
| Pregunta con botones si no hay invitación | opcional |
| `source` y `projectSlug` en el lead | verificar que `upsertDiscordLead` los reciba |
