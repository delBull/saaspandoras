# Cerrar S'Narai IG y después el ciclo por red

Estado al 5 dic 2026. Qué falta para dar IG por terminado, cómo se mide y se
recicla lo que funciona, y en qué orden se pasa a X, Discord y web3.

Regla del ciclo: **no se abre la siguiente red hasta cerrar la anterior**. Cada
red se cierra con el mismo criterio: contenido programado, mecánica de respuesta
funcionando, medición activa y portal mostrando la verdad.

---

## 1. Qué está hecho en IG

| Pieza | Estado |
|---|---|
| Identidad visual y kit de reels | hecho |
| 6 tipos de guion, sin repetir dos seguidos | hecho |
| 55 elementos programados (5 dic → 14 ene) | hecho |
| Carruseles en 3 plantillas | hecho |
| Historias en video (12) + imágenes | hecho |
| Comentario → DM con enlace | hecho, probado en 01 y 02 |
| Lead → oportunidad CRM (trigger) | hecho, probado |
| Publicación | **script local**, no worker |
| Calendario en portal | hecho, lee código, no base |
| Audio de IG | paso humano en la app |
| Medición | **no existe** |

## 2. Lo que falta para cerrar IG

### 2.1 Publicación que no dependa de una Mac encendida

Hoy `scripts/publish_schedule.py` corre en local. Si la máquina duerme, no se
publica y nadie se entera.

- Tabla `content_publications` (tenant, serie, fecha, media_id, permalink, estado).
- Worker con el token del tenant, idempotente por `(tenant, serie, fecha)`.
- Aviso por Telegram si una pieza no publicó 30 minutos después de su hora.

**Terminado cuando:** un reel programado sale sin la Mac y el portal lo marca
`publicado` con su permalink.

### 2.1.1 Auditoría de duplicados (5 dic)

Revisión de los 55 elementos del calendario:

| Chequeo | Resultado |
|---|---|
| Archivos repetidos entre piezas | **ninguno** |
| Títulos duplicados | **1** — «El plano» en C5 y en el reel 14 → C5 pasa a «Ficha del edificio» |
| Portadas compartidas | **1** — `cover-06.jpg` en las series 06 y 10 → la 10 tiene portada propia |
| Historias de video / de imagen | 17 / 16 |

Los «faltantes» eran reales: ningún archivo faltaba. Lo que sí había era solape
de tema y una portada prestada. Corregido y regenerada la carpeta de entrega.

### 2.2 Flujo de respuesta completo

Existe: comentario → DM con enlace. Falta el resto de la cadena.

- DM con enlace → respuesta del usuario → captura de WhatsApp.
- Palabras clave por pieza (`SNARAI`, `PLANO`, `CONTRATO`) → plantilla distinta.
- Guardar el `media_id` de origen en el lead (hoy se pierde).
- Re-enganche: máximo 2 intentos (+18 h, +23 h), nunca después de 24 h, sólo
  09:00–21:00, y se detiene con respuesta, opt-out o handoff.
- Opt-out explícito y lista de supresión.

**Terminado cuando:** un comentario nuevo termina en lead con origen, y el
re-enganche se detiene solo en los cuatro casos.

### 2.3 Cableado con el portal

- El calendario debe leer la base, no un módulo TS (`snarai-calendar.ts`).
- Cada pieza: estado, permalink, métricas, audio pendiente, botón de aprobación.
- Vista de "lo que sale hoy" y "lo que falló".
- Aprobaciones: nada se publica sin `approved`.

### 2.4 Medición (bloqueante para todo lo demás)

Sin esto, el ciclo no tiene freno ni acelerador.

---

## 3. Sistema de medición, reposteo y extracción

Esto es lo que se hereda a un tenant. Se documenta como mecanismo, no como
costumbre.

### 3.1 Qué se mide y cuándo

| Momento | Métricas |
|---|---|
| 24 h | alcance, impresiones, guardados, compartidos, comentarios, visitas al perfil, seguidores nuevos |
| 72 h | lo anterior + DMs iniciados y leads creados (cruce con CRM) |
| 7 d | alcance total, retención media del video, fuente del tráfico |

Fuente: Graph API `/insights` por `media_id`. Una fila por pieza y momento; nunca
se sobrescribe, se acumula.

### 3.2 Umbrales de decisión

Se calculan contra la **mediana de las últimas 10 piezas**, no contra un número
fijo. Así el criterio se ajusta solo.

| Señal | Umbral | Acción |
|---|---|---|
| Alcance | > 1.5× mediana | **reposteo** a 21 días, portada y gancho nuevos |
| Guardados | > 3 % del alcance | **convertir en carrusel** con la misma tesis |
| Compartidos | > 1 % del alcance | **extraer escena** y publicar como historia |
| Retención media | < 40 % | **matar el gancho**: rehacer los primeros 3 s |
| Comentarios con intención | ≥ 5 | cola de DM prioritaria |
| DMs → lead | conversión < 20 % | revisar el DM, no la pieza |

### 3.3 Reposteo

- Nunca el archivo idéntico: portada nueva y primer segundo distinto.
- 21 días después como mínimo; 90 días para volver al mismo tema.
- Registro `reposts` con `source_media_id` para no repetir.
- Se repostea lo que funcionó, no lo que gustó.

### 3.4 Extracción de escenas

Cada pieza ya tiene tiempos por beat. La extracción es mecánica:

```text
beat i  →  clip de 6–10 s vertical, subtítulo quemado
        →  historia (9:16)
        →  clip corto para X (si aplica)
        →  material para el reposteo
```

Regla: una escena extraída sólo se publica si se sostiene sola —si necesita el
beat anterior para entenderse, no sirve.

### 3.5 Dónde vive

```text
content_metrics     media_id, momento, alcance, guardados, compartidos, …
content_decisions   media_id, señal, umbral, acción tomada, fecha
reposts             source_media_id, fecha, pieza nueva
```

El portal muestra las tres señales por pieza y la acción sugerida. La decisión
la toma una persona; el sistema sólo propone.

---

## 4. El ciclo por red

No se trata de publicar lo mismo en cinco sitios. Cada red tiene su forma y su
función, y se hereda el **sistema**, no el archivo.

| Orden | Red | Función | Qué se hereda | Qué se reescribe |
|---|---|---|---|---|
| 1 | **Instagram** | descubrimiento y prueba visual | kit, guiones, medición | — |
| 2 | **X** | tesis y conversación pública | medición, tesis, escenas | formato: texto + clip de 20 s, hilo |
| 3 | **Discord** | comunidad y soporte | medición, mecánica de respuesta | tono: conversación, no broadcast |
| 4 | **web3** | prueba y propiedad | identidad, contratos | prueba onchain, acceso token-gated |

### Criterio para pasar de una red a la siguiente

```text
IG cerrado  =  4 semanas publicando sin huecos
            +  medición corriendo
            +  flujo comentario→DM→lead sin fugas
            +  al menos 1 reposteo y 1 escena extraída ejecutados
```

Sólo entonces se abre X. Y así con cada una. Al cerrar web3 se vuelve a IG con
lo aprendido: el ciclo no termina, cambia de escala.

### Cadencia del ciclo

```text
4-6 semanas por red · 2 semanas de cierre y documentación · siguiente red
```

## 5. Fuera de redes (después de cerrar IG)

No compite con el contenido: lo alimenta.

- **Listas propias:** family offices, brokers de Riviera, desarrolladores.
- **Scraping responsable:** sólo fuentes públicas, respetar `robots.txt` y los
  términos de cada sitio, sin datos personales de personas físicas, con registro
  de origen. Si una fuente lo prohíbe, no se usa.
- **Email:** dominio calentado 3 semanas, consentimiento explícito, secuencia de
  4 correos, baja en un clic.
- **Objetivo:** mandar tráfico a IG, a la web o a Hermes — no sustituirlos.

## 6. Deal pods (track separado)

No van en redes. El trabajo es outreach directo y dossier:

- lista de family offices y family offices single-family por geografía,
- dossier por deal (NDA → POF → OM, ya existe el flujo de firma),
- seguimiento con el mismo motor de re-enganche, con otros límites,
- medición: reuniones por 100 contactos, no alcance.

Se abre cuando IG esté cerrado y el motor de contenido esté probado, porque
comparte la misma infraestructura de seguimiento.

## 7. Orden de ejecución

1. **Coste de Vercel resuelto** (sin deploy no hay nada). Ver `VERCEL-COSTO-2026-12.md`.
2. Publicación en base + worker.
3. Flujo de respuesta completo con re-enganche.
4. Medición + portal.
5. Reposteo y extracción (primer ciclo real).
6. Cierre de IG y paso a X.

## 8. Lo que bloquea hoy

| Bloqueo | Dueño |
|---|---|
| Deploy detenido por coste | Marco |
| Audio de IG (paso humano) | Marco |
| Fotos y distancias para C1 | Marco |
| Publicación sin Mac | desarrollo |

---

## 9. Esquema revisado (listo para migrar cuando se autorice el deploy)

Revisión del borrador anterior. Cambios contra la primera versión, y por qué.

### 9.1 Correcciones al borrador

| Hallazgo | Corrección |
|---|---|
| `canonicalOrgId` en este sistema es **slug** (`pandoras`, tenant), no uuid | `canonical_org_id text` |
| Faltaba la hora de publicación por tenant | nueva tabla `content_settings` |
| `approved boolean` no deja auditoría | `approved_by`, `approved_at` |
| Dos workers podían publicar la misma pieza | estado `publishing` + `locked_until` (lease de 10 min) |
| Métricas podían duplicarse | `unique (publication_id, window_hours)` |
| El audio de IG es paso humano y no tenía rastro | `ig_audio`, `ig_audio_confirmed_at` |
| Sin índices para el worker | `(status, scheduled_at)` y `(canonical_org_id, scheduled_at)` |

### 9.2 DDL definitivo

```sql
create table content_settings (
  canonical_org_id text primary key,
  timezone         text not null default 'America/Mexico_City',
  publish_hour     int  not null default 20,       -- 20:00 local
  reels_per_week   int  not null default 3,
  updated_at       timestamptz default now()
);

create table content_publications (
  id                uuid primary key default gen_random_uuid(),
  canonical_org_id  text not null references content_settings(canonical_org_id),
  series            text not null,
  title             text not null,
  kind              text not null check (kind in ('reel','carousel','story')),
  scheduled_at      timestamptz not null,
  status            text not null default 'pending'
                    check (status in ('pending','publishing','published','failed','skipped')),
  locked_until      timestamptz,
  attempts          int not null default 0,
  media_urls        jsonb not null default '[]',
  cover_url         text,
  caption           text,
  ig_audio          text,
  ig_audio_confirmed_at timestamptz,
  approved          boolean not null default false,
  approved_by       text,
  approved_at       timestamptz,
  media_id          text,
  permalink         text,
  published_at      timestamptz,
  error             text,
  created_at        timestamptz default now(),
  updated_at        timestamptz default now(),
  unique (canonical_org_id, series)
);

create index content_publications_due on content_publications (status, scheduled_at);
create index content_publications_org on content_publications (canonical_org_id, scheduled_at desc);

create table content_metrics (
  id             bigserial primary key,
  publication_id uuid not null references content_publications(id) on delete cascade,
  window_hours   int  not null check (window_hours in (24,72,168)),
  reach          int, impressions int, saves int, shares int, comments int,
  profile_visits int, follows int, dm_started int, leads_created int,
  retention_pct  numeric(5,2),
  raw            jsonb,
  captured_at    timestamptz not null default now(),
  unique (publication_id, window_hours)
);

create table content_decisions (
  id             bigserial primary key,
  publication_id uuid not null references content_publications(id) on delete cascade,
  signal         text not null check (signal in ('reach','saves','shares','retention','comments','dm')),
  value          numeric,
  threshold      numeric,
  action         text not null check (action in ('repost','carousel','scene','kill_hook','none')),
  reason         text,
  taken_by       text not null default 'system',
  taken_at       timestamptz default now()
);

create table reposts (
  id              bigserial primary key,
  source_media_id text not null,
  publication_id  uuid references content_publications(id),
  created_at      timestamptz default now(),
  unique (source_media_id, publication_id)
);
```

### 9.3 Reglas que el esquema obliga

1. **Aislamiento**: toda consulta filtra por `canonical_org_id` resuelto en
   servidor. El org nunca viene del cliente.
2. **Idempotencia**: `(org, series)` único. Reintentar no duplica; el worker
   toma la fila con `locked_until` y la suelta al terminar.
3. **Aprobación con nombre**: sin `approved_by` no se publica. El booleano solo
   no basta para auditar.
4. **Audio humano**: la pieza puede publicarse con `ig_audio` sugerido, pero el
   portal muestra "audio pendiente" hasta `ig_audio_confirmed_at`.
5. **Métricas acumuladas**: una fila por ventana; nunca se sobrescribe.
6. **Zona horaria**: `scheduled_at` en UTC; la hora local sale de
   `content_settings`.

### 9.4 Migración desde el módulo actual

```text
1. seed: insertar las 55 filas desde `snarai-calendar.ts` + `schedule.json`
2. el módulo TS queda como respaldo de una semana y luego se borra
3. el calendario del portal lee de la base (misma forma de datos)
4. `publish/run.py` cambia el manifiesto por la consulta a la base
```

### 9.5 Endpoints y pantallas

| Endpoint | Método | Quién |
|---|---|---|
| `/api/v1/content/publications` | GET | portal y Growth OS, filtrado por contexto |
| `/api/v1/content/publications/[id]` | GET/PATCH | aprobar, marcar audio, cancelar |
| `/api/v1/content/metrics/[id]` | GET | detalle de pieza |
| `/api/v1/content/decisions` | GET/POST | Growth OS |
| `/api/cron/content-publish` | GET (cron) | worker |

| Pantalla | Portal | Contenido |
|---|---|---|
| Calendario del mes | **tenant** `/portal/<org>/calendar` | piezas, estado, audio pendiente |
| Calendario operativo | **Growth OS** `/growth-os/organizations/<org>/calendar` | lo mismo + errores y reintentos |
| Ficha de pieza | ambos | métricas 24/72/168 h, acción sugerida |
| Bandeja de decisiones | **Growth OS** | reposteos, escenas, ganchos a rehacer |
| Medición agregada | **Growth OS** | mediana de 10 piezas, mejores formatos |
| "Sale hoy" | **Hermes TMA** (sólo lectura) | qué publica hoy y si falló |

Hermes no publica ni aprueba: avisa. La autoridad está en el portal del tenant
(aprobar) y en Growth OS (operar).

---

## 10. Decisión: cuenta de X

**Una sola cuenta de Pandora's, no una por tenant.**

Razones:

| Criterio | Cuenta de Pandora's | Cuenta por tenant |
|---|---|---|
| Autoridad acumulada | se suma en un solo perfil | se reparte y ninguna crece |
| Operación | un calendario, una voz, un equipo | N canales que mantener |
| Coste de API | un tier | un tier por cuenta |
| Riesgo | una cuenta puede mezclar temas | aislamiento por marca |

Cómo se evita que se vuelva un batiburrillo:

```text
serie por tenant        S'Narai · <tema> · 3 de 8
cuenta fija             @pandoras (o el handle que se registre)
bio con enlaces         snarai.aztecaz.xyz y el portal del tenant
hilo por pieza          no se mezclan tenants en un mismo hilo
```

Si algún día un tenant necesita voz propia —por contrato o por audiencia—, se
abre cuenta y se migra la serie, no antes.

**Antes de abrir:** verificar el tier de la API de X. Publicar por API no es
gratis en todos los niveles y no doy el precio por hecho. Si el tier no alcanza,
X se opera a mano el primer mes y se automatiza después.
