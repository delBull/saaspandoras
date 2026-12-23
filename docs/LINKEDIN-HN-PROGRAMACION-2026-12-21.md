# Programación LinkedIn + HN en `launch_events` (2026-12-21)

**Estado:** `IMPLEMENTED + WIRED` en DB (`launch_events` de `pandoras`). No se publicó nada, no se envió ningún DM/invitación, no se hizo push ni deploy.

- **Mecanismo:** `launch_events` + cron `/api/cron/launches` (horario). Avisa T-24 h y T-1 h antes de cada evento por el webhook de Discord de Pandora's (`DISCORD_WEBHOOK_PANDORAS_ALERTS`; en producción el proyecto `pandoras-dashboard` tiene la variable configurada). Si Discord falla, cae a Telegram del tenant.
- **Media:** cada evento lleva `payload.media` con la ruta del PNG/PDF/carpeta; el aviso de Discord la muestra como ruta. El contenido va en `payload.copy` (copy + primer comentario), `action`, `target`, `checklist`.
- **Publicación:** LinkedIn y HN son **manuales por diseño**. El aviso entrega copy, acción y checklist; Marco publica y luego marca `publish "<título>" <url>`.
- **Nuevos eventos insertados:** 26 (13 página P01–P13 + 5 página P14–P18 + 7 founder F00–F06 + 1 HN). Los 10 eventos históricos/planificados previos de `launch_events` se conservan.
- **Aprobación:** las piezas nuevas de archivo están `draft` y P04–P13 están `DRAFT` en `content_calendar_items`; sus avisos incluyen “Aprobar copy antes de publicar”. No se marcó ninguna como publicada.
- **Cambio 21 dic (tarde):** P01 y HN movidos a martes 22 dic; post 01 EN completado con copy en inglés, acción y checklist. Resto de fechas sin cambio.

## Calendario (hora CDMX, America/Mexico_City)

| Fecha | Hora | Cuenta / canal | Pieza | Media |
|---|---|---|---|---|
| mar 22 dic 2026 | 09:00 | Página Pandora's | `P01` Hermes propone, una persona autoriza (movido de lun 21) | `content/linkedin/pandoras-page/media/2026-12-21_p01.png` |
| mar 22 dic 2026 | 09:30 | Marco founder | `launch_events` post 01 EN · 79 CPU-hours | — (existente) |
| mar 22 dic 2026 | 10:00 | Marco founder | `launch_events` invitación 01 · family office | — (existente) |
| mié 23 dic 2026 | 09:00 | Página Pandora's | `P02` Un lead sin origen no es medible | `.../2026-12-23_p02/` (PDF + 6 slides) |
| vie 25 dic 2026 | 09:00 | Página Pandora's | `P03` Due diligence antes de digitalizar | `.../2026-12-25_p03.png` |
| lun 28 dic 2026 | 09:00 | Página Pandora's | `P04` Qué delegar a un agente y qué no | `.../2026-12-28_p04/` (PDF + 6 slides) |
| mar 29 dic 2026 | 09:00 | Página Pandora's | `P14` Infraestructura para lo que viene | `.../2026-12-29_infrastructure-for-what-comes-next/` (PDF + 7 slides) |
| mié 30 dic 2026 | 08:30 | Marco founder | `launch_events` post 02 · el formulario de un campo | — (existente) |
| mié 30 dic 2026 | 09:00 | Página Pandora's | `P05` Consentimiento y atribución no son lo mismo | `.../2026-12-30_p05.png` |
| vie 1 ene 2027 | 09:00 | Página Pandora's | `P06` Deal Room: el expediente antes del pitch | `.../2027-01-01_p06/` (PDF + 6 slides) |
| lun 4 ene 2027 | 09:00 | Página Pandora's | `P07` Canales separados, identidad compartida | `.../2027-01-04_p07.png` |
| mar 5 ene 2027 | 09:00 | Marco founder | `F00` Declaración de posicionamiento | `content/linkedin/marco-founder/media/2027-01-05_positioning-declaration.png` |
| **mar 22 dic 2026** | **07:00** | **Hacker News** | **What a one-field lead form taught us about attribution** (movido de 6 ene) | — (text post) |
| mié 6 ene 2027 | 09:00 | Marco founder | `F01` No construyo productos aislados, construyo sistemas | `.../2027-01-06_no-construyo-productos-aislados.png` |
| mié 6 ene 2027 | 09:00 | Página Pandora's | `P08` Medir el costo por lead calificado | `.../2027-01-06_p08/` (PDF + 6 slides) |
| jue 7 ene 2027 | 09:00 | Marco founder | `F02` El problema de las empresas no es la falta de IA | `.../2027-01-07_el-problema-no-es-la-falta-de-ia.png` |
| vie 8 ene 2027 | 09:00 | Página Pandora's | `P09` Activos reales: del expediente al derecho | `.../2027-01-08_p09.png` |
| lun 11 ene 2027 | 09:00 | Página Pandora's | `P10` Seguimiento que no se pierde | `.../2027-01-11_p10.png` |
| mar 12 ene 2027 | 09:00 | Marco founder | `F03` Un agente inteligente sin límites es un riesgo, no una ventaja | `.../2027-01-12_un-agente-sin-limites-es-un-riesgo.png` |
| mié 13 ene 2027 | 08:30 | Marco founder | `launch_events` post 03 · no automatizar LinkedIn | — (existente) |
| mié 13 ene 2027 | 09:00 | Página Pandora's | `P11` Pipeline con origen: Hermes, Growth o RWA | `.../2027-01-13_p11/` (PDF + 6 slides) |
| jue 14 ene 2027 | 09:30 | Marco founder | `launch_events` comentario 02 · cambio de administrador | — (existente) |
| vie 15 ene 2027 | 09:00 | Página Pandora's | `P12` Cómo aplicar a due diligence | `.../2027-01-15_p12.png` |
| lun 18 ene 2027 | 09:00 | Página Pandora's | `P13` 72 horas para probar Hermes + Growth | `.../2027-01-18_p13.png` |
| mar 19 ene 2027 | 09:00 | Marco founder | `F04` Lo que ocho años alrededor de blockchain me enseñaron sobre confianza | `.../2027-01-19_ocho-anos-blockchain-confianza.png` |
| mié 20 ene 2027 | 10:00 | Marco founder | `launch_events` invitación 02 · operador de activos | — (existente) |
| jue 21 ene 2027 | 09:00 | Marco founder | `F05` Por qué conectar sistemas puede crear más valor que crear otra herramienta | `.../2027-01-21_conectar-sistemas-crea-mas-valor.png` |
| mar 26 ene 2027 | 09:00 | Marco founder | `F06` Lo que estamos construyendo en Pandora's y por qué | `.../2027-01-26_lo-que-construimos-en-pandoras.png` |
| mié 27 ene 2027 | 08:30 | Marco founder | `launch_events` post 04 · medir a mano y decirlo | — (existente) |
| mar 2 feb 2027 | 09:00 | Página Pandora's | `P15` No necesitas más leads; necesitas saber cuál sigue | `.../2027-02-02_no-necesitas-mas-leads.png` |
| jue 4 feb 2027 | 09:00 | Página Pandora's | `P16` Un agente de IA no debe decidir por ti | `.../2027-02-04_un-agente-de-ia-no-debe-decidir-por-ti.png` |
| mar 9 feb 2027 | 09:00 | Página Pandora's | `P17` RWA no es vender tokens: es ordenar el activo | `.../2027-02-09_rwa-no-es-vender-tokens.png` |
| jue 11 feb 2027 | 09:00 | Página Pandora's | `P18` Lo que aprendimos cerrando un cliente con flujo automatizado | `.../2027-02-11_el-sistema-no-reemplaza-el-cierre.png` |

## Copys

- **F00–F06:** completos en `content/linkedin/marco-founder/2027-*.md` (`## Copy` + `## Primer comentario`); también en `launch_events.payload.copy`.
- **P14–P18:** completos en `content/linkedin/pandoras-page/2026-12-29_*.md` y `2027-02-*.md`; también en `launch_events.payload.copy`.
- **P01–P13:** copy armado desde `content_calendar_items` (hook + beats sin prefijo “Slide N:” + enlace de atribución en el primer comentario); en `launch_events.payload.copy`. P01–P03 `APPROVED`; P04–P13 `DRAFT` (revisar antes de publicar).
- **HN 6 ene 2027 07:00 CDMX / 08:00 ET** — título: `What a one-field lead form taught us about attribution` (54 caracteres).
  Cuerpo y primer comentario completos en `launch_events.payload.copy`; resumen: experiencia real con formulario de un campo, cookie de atribución `pd_attr` con allowlist y 90 días, consentimiento separado con unique `(consent_id, sequence, step)`, y fallo de CRM que ya no tumba el intake (`growthSync: "FAILED"` + alerta + replay). Sin enlaces al producto, sin cifras inventadas.

## Notas de operación

- **Paralelo a otras redes:** las piezas de página y founder van en días/horas propias (09:00 CDMX; founder y página pueden coincidir el mismo día pero en cuentas separadas). IG/FB/X mantienen su horario propio cuando se desbloqueen claims/credenciales.
- **Avisos:** cada evento dispara T-24 h y T-1 h; si pasa sin marcarse, un solo recordatorio de vencido. No repetir avisos manualmente.
- **Media en Discord:** se muestra la ruta; Discord no adjunta archivos locales desde el webhook actual. Si Marco quiere el archivo adjunto, hay que subir la media a Blob y poner la URL pública en `payload.media`.
- **Duplicados:** los eventos previos de `launch_events` (founder) se conservan; no se duplicó ningún título (clave natural `(org, kind, title)`).

## Validación

```sql
select kind, title, scheduled_at, status from launch_events
where canonical_org_id = 'pandoras' and status = 'planned' and scheduled_at > now()
order by scheduled_at;
```
Resultado: 26 eventos nuevos insertados (13 + 5 + 7 + 1), más los eventos previos.
