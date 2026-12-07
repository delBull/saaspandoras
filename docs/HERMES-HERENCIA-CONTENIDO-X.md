# Herencia a Hermes: contenido y publicación en X

Estado al 7 dic 2026. Lo que hay, qué falta ajustar y en qué orden, para que otro
tenant lo use sin reescribir nada.

---

## 1. Lo que ya está construido y funciona

| Pieza | Dónde | Estado |
|---|---|---|
| OAuth 2.0 con PKCE | `lib/integrations/x-oauth.ts` | **funcionando** (@pandorasfinance) |
| Tokens cifrados (AES-256-GCM) | `integration_credentials` | funcionando |
| Refresh automático | `getValidAccessToken()` | probado |
| Cola de publicaciones | `x_posts` | 20 piezas cargadas |
| Publicador | `/api/cron/publish-x` | probado: 1 pieza publicada |
| Tarjetas 16:9 | `out/x/*.png` (Remotion) | 8 variantes |
| Calendario | `docs/X-CALENDARIO-20.md` | 20 piezas, 7–23 dic |
| Limpieza de cuenta | `DELETE /integrations/x/posts` | 31 posts borrados (con respaldo) |

## 2. Lo que Hermes necesita heredar

### 2.1 Contrato de capacidad

Hermes **propone**, no publica. La secuencia obligatoria:

```text
Hermes propone pieza
  → se guarda en x_posts con status = 'pending'
  → Governance aprueba (approved_by)
  → el cron publica
  → queda tweet_id y estado
```

Sin `approved` no sale nada. El publicador ya filtra por estado, así que el gate
es de datos, no de código.

### 2.2 Variables por organización

Hoy todo está fijo a `pandoras`. Para heredar hay que parametrizar:

| Hoy | Debe ser |
|---|---|
| `X_DEFAULT_ORG_ID = pandoras` | `content_settings.canonical_org_id` por tenant |
| `X_CLIENT_ID` / `X_CLIENT_SECRET` globales | por app: una app de X por tenant, o una compartida con cuentas distintas |
| `META_IG_ACCESS_TOKEN_SNARAI` | `integration_credentials` por org y proveedor |
| Cuenta `@pandorasfinance` | `integration_credentials.account_handle` por org |

`integration_credentials` ya tiene `(canonical_org_id, provider)` como llave, así
que soporta N tenants sin cambio de esquema.

### 2.3 Reglas que hay que respetar al heredar

1. **Un token por organización**, nunca compartido entre tenants.
2. **Rate limit por app**: X limita por app y por usuario. Con varios tenants en
   una app, el límite se reparte; conviene una app por tenant si crece.
3. **Idempotencia** por `(canonical_org_id, series)`: ya está.
4. **Aislamiento**: toda consulta filtra por org resuelto en servidor. Nunca por
   el que manda el cliente.
5. **Créditos**: el saldo de X es de la app, no del tenant. Hay que decidir si se
   factura al tenant o se absorbe.
6. **Refresh**: si el refresh falla, la pieza queda `pending` y se avisa; nunca se
   borra la cola.

### 2.4 Pendiente declarado: consumo por tenant

Documentado para hacerlo después, no ahora. Cuando un tenant herede el sistema,
hay que saber cuántas peticiones de API consume, porque el saldo es de la app y
no del tenant.

```sql
content_api_usage (
  canonical_org_id text not null,
  provider         text not null,      -- 'x' | 'instagram'
  day              date not null,
  requests         int  not null default 0,
  unique (canonical_org_id, provider, day)
)
```

Reglas:

1. Cada llamada a la API del proveedor incrementa el contador de la organización.
2. El cron de métricas y el publicador cuentan igual: una petición es una petición.
3. Con el contador se puede facturar al tenant o poner un tope diario.
4. Sin contador, el primer tenant ruidoso consume el saldo de todos.

**No está implementado.** Se hace al heredar, no antes.

### 2.5 Lo que falta construir

| Pieza | Por qué |
|---|---|
| Aprobación en el portal | hoy se aprueba por base; falta botón y `approved_by` |
| Adjuntar tarjeta | requiere `/2/media/upload`; depende del tier |
| Medición | impresiones, clics, respuestas y seguidores por pieza |
| Consumo por tenant | registrar peticiones de API para facturar o limitar |
| UI del calendario de X | hoy el calendario del portal lee IG, no X |

## 3. Consumo de API: cómo no gastar de más

Medido en la limpieza y la primera publicación:

```text
listar 31 posts        ~2 peticiones
borrar 31 posts        31 peticiones
publicar 1 pieza       1 petición de creación
estado/metadatos       ~3 peticiones
total del día          ~37 peticiones
```

Con $5 de crédito, ese volumen da para semanas si se publica una vez al día.
Las reglas para que no se dispare:

1. **No sondear**: nada de listar cada 15 minutos. El cron de X corre **cada
   hora** y sólo publica si hay algo vencido.
2. **Sin reintentos ciegos**: si la API responde 402, la cola se detiene.
3. **Un delete por post**, nunca “borrar todo” en bucle abierto.
4. **No leer métricas más de 3 veces por pieza** (24 h, 72 h, 7 d).

## 4. Orden para heredar (cuando toque)

```text
1. parametrizar org en x_posts y en el cron            (1 archivo)
2. mover credenciales de IG a integration_credentials  (migración aditiva)
3. botón de aprobación en el portal                    (UI)
4. medición por pieza                                  (tabla + cron)
5. consumo por tenant                                  (contador de peticiones)
```

Cada paso es aditivo. Ninguno requiere reescribir el publicador.

## 5. Lo que NO se hereda

- La cuenta `@pandorasfinance`: es de Pandora's. Un tenant con cuenta propia
  necesita su propia app y su propio OAuth.
- El contenido: cada tenant escribe el suyo. Lo que se hereda es el sistema
  (cola, aprobación, publicación, medición), no el guion.
- El saldo de créditos: es de la app.
