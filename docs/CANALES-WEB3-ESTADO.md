# Canales y web3: dónde vamos

Revisión del 8 dic 2026 contra la base de producción. **Sin deploy.**

---

## 1. Instagram

| Dato | Valor |
|---|---|
| Publicadas | **2** (7 y 8 dic) |
| Pendientes | **53** — 31 historias, 17 reels, 4 carruseles |
| Ventana | 6 dic → **15 ene** |
| Aprobadas | 52 de 53 (`approved = true`) |
| **Con responsable de aprobación** | **0** — `approved_by` vacío en las 53 |
| Métricas capturadas | **1** fila |

Estado: **funciona solo**. El cron toma `status='pending' and approved=true` y
publica a las 20:00 CDMX. La pieza restante sin aprobar es una historia.

Lo que falta:

1. `approved_by` con nombre: hoy "aprobado" no tiene responsable.
2. Confirmación de audio (`ig_audio_confirmed_at` está nula en todas). La columna
   existe pero **ningún código la usa como compuerta**: si el audio importa, hoy
   nada lo impide.
3. Más inventario antes del 15 de enero.

## 2. X

| Dato | Valor |
|---|---|
| Publicadas | **4** |
| Pendientes | **16** — 9 dic → **23 dic** |
| Aprobación | **no existe compuerta** |
| Métricas | **2** filas |

Estado: **funciona solo, pero publica sin aprobación**. El publicador filtra
`status='pending' and scheduled_at <= now()` y nada más. Para una cuenta que
habla del ecosistema, eso contradice la regla del sistema.

Riesgo real: **se queda sin cola el 23 de diciembre**, nueve días antes que IG.

Y una limitación de diseño: **X es una sola cuenta** (`@pandorasfinance`) para
todo el ecosistema. No es heredable por tenant sin crear cuentas nuevas.

## 3. Discord

| Dato | Valor |
|---|---|
| Gateway | **online** en Railway |
| Canales | 13 en 6 categorías |
| Invitaciones con atribución | **5** |
| Invitaciones usadas | **0** |
| DM de bienvenida | implementado |
| Credencial de visitante | **tabla inexistente en la base** |

Estado: el servidor está armado y el bot responde, pero **la cadena de
atribución está en cero**: nadie ha entrado por una invitación rastreada, así que
no hay de dónde sacar de qué canal vino alguien.

Y la credencial de visitante: `visitor_credentials` se crea con
`create table if not exists` y **no existe** en la base de contenido. Conclusión
honesta: el flujo nunca se ejecutó en producción. Está `IMPLEMENTED — NOT WIRED`.

Falta: una prueba real (salir y volver a entrar con una invitación), verificar que
la tabla se crea y que el contador del TMA lee de ahí.

## 4. Web3

| Pieza | Estado |
|---|---|
| Colecciones NFT del tenant | **1** |
| Emisiones NFT | **11** |
| Caché de ownership | **0 filas** |
| Deploy on-chain de S'Narai | **1 completado** (5 jul) + varios fallidos ese día |
| Tablas del kernel (`protocol_instances`, `protocol_projects`) | **no existen** — la migración no se aplicó |
| Credencial de visitante off-chain | implementada, sin tabla |
| Portal RWA | `snarai.aztecaz.xyz` — vive en otro repo |

Estado: hay emisiones y hubo un deploy, pero **el estado on-chain no es
consultable desde el dashboard**. El kernel de despliegues sigue en la tabla
legacy `deployment_jobs`.

Lo que falta, en orden:

1. **Credencial de visitante verificable.** Una tabla, una emisión real, un
   contador que no mienta.
2. **Lectura de ownership.** `nft_ownership_cache` vacío: nadie puede probar
   "esta wallet tiene credencial" sin consultar la cadena en vivo.
3. **Decidir el kernel.** Si `protocol_instances` no se migra, el dashboard nunca
   sabrá el estado real de los contratos de S'Narai.
4. **Un canal web3 propio.** Hoy Discord es el puente; Telegram existe
   (`t.me/snaraiassit_bot`) pero no está en el embudo de captura.

## 5. Resumen por canal

| Canal | Publica solo | Captura | Métricas | Heritable a tenants |
|---|---|---|---|---|
| **Instagram** | sí | sí (DM → WhatsApp) | 1 fila | sí, con token por tenant |
| **X** | sí, **sin aprobación** | no | 2 filas | **no**: cuenta única |
| **Discord** | — | invitaciones en 0 | parcial | sí |
| **Web3** | — | credencial sin verificar | no | sí, por diseño |

## 6. Lo que yo haría primero

```text
1. aprobar el lote con nombre            cierra el control y desbloquea el resto
2. igualar X a enero                     evita el hueco del 23 dic
3. poner compuerta de aprobación en X    alinea con la regla del sistema
4. probar la credencial de Discord       convierte "implementado" en "verificado"
5. llenar nft_ownership_cache            hace verificable la credencial
```

Ninguno de los cinco requiere una decisión de producto: son huecos operativos.
