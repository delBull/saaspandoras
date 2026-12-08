# Dominio de envío por tenant: qué hay, qué se hereda y cómo

Preparado el 8 dic 2026. Responde a: *¿usamos `snarai@pandoras.finance` o
autorizamos un dominio como ya se hace en Growth?* **Sin deploy.**

> **Estado al 8 dic 2026:** nivel A **implementado** —
> `lib/email/identity.ts` + `tenantRuntimeConfig.emailIdentity` de S'Narai +
> campo `emailIdentity` en el agregado del proyecto. Niveles B y C: diseñados,
> no construidos (ver §8).

---

## 1. Lo que ya existe (y por qué no se reutiliza tal cual)

| Pieza | Qué es | Se puede usar para correo |
|---|---|---|
| `projects.allowed_domains` | lista de dominios **web** del proyecto | **No** |
| `/api/v1/projects/[id]/domain` + `ProjectDomainService` | agregado del proyecto servido a developers con API key | **Sí, como vehículo** |
| `IntegrationKeyService` | autoriza al developer (API key por cliente) | **Sí** |
| `RESEND_FROM_EMAIL` | remitente por defecto (`noreply@…`) | **Sí, es el fallback** |
| `sendEmail({ from })` | ya acepta `from` por envío | **Sí, sin tocar la firma** |

`allowed_domains` **no** sirve para esto y no hay que forzarlo: autoriza destinos
web (se usa fail-closed en `/api/v1/catalog` para no abrir enlaces fuera de la
lista). Si se reutilizara para correo, un dominio autorizado para *mostrar un
enlace* pasaría a autorizar *enviar correo en nombre del tenant*. Son autoridades
distintas y mezclarlas es exactamente el tipo de atajo que rompe el modelo.

Lo que **sí** se reutiliza es el patrón: un servicio resuelve, por tenant, qué
identidad está autorizada, y el agregado del proyecto la expone para que
developers y portales la hereden sin configuración extra.

## 2. Los tres niveles, en orden de costo

### Nivel A — alias en el dominio de Pandora's (hoy, 10 minutos)

```text
S'Narai <snarai@pandoras.finance>
```

El dominio ya está verificado en Resend. No hay DNS que tocar, no hay costo, no
hay código. `sendEmail` ya acepta `from`, así que basta pasar el valor.

**Riesgo, y es real:** la reputación es compartida. Si un tenant manda correo a
una lista comprada, el que se quema es `pandoras.finance` — el dominio del que
salen los magic links y los avisos de pago. Por eso el nivel A sólo vale para
transaccional y volúmenes bajos, nunca para secuencias masivas.

### Nivel B — subdominio por tenant (recomendado)

```text
S'Narai <hola@correo.snarai.pandoras.finance>
```

Un subdominio tiene su propia reputación y su propio DKIM. Si S'Narai se quema,
`pandoras.finance` sigue limpio; y viceversa. `pandoras.finance` sigue siendo el
ancla de confianza (el padre firma la delegación).

Costo: **cero** en Resend. Trabajo: tres registros DNS por tenant, una vez.

### Nivel C — dominio propio del tenant (etapa estratégica)

```text
S'Narai <hola@snarai.mx>
```

El tenant pone su dominio. Se verifica con un TXT, exactamente el mismo
mecanismo que ya se usa para autorizar developers. Es lo que conviene cuando
S'Narai deje de ser marca de Pandora's y pase a ser su propia entidad.

## 3. La tabla (aditiva, una sola)

```sql
tenant_email_domains (
  id                 uuid primary key,
  canonical_org_id   varchar not null,          -- 'snarai', 'pandoras'
  kind               varchar not null,          -- 'platform' | 'subdomain' | 'custom'
  domain             varchar not null,          -- 'correo.snarai.pandoras.finance'
  from_name          varchar,                   -- "Equipo de S'Narai"
  from_local         varchar,                   -- 'hola'
  reply_to           varchar,
  status             varchar not null,          -- PENDING | VERIFIED | REVOKED
  dns_records        jsonb,                     -- spf/dkim/dmarc esperados
  verified_at        timestamptz,
  verified_by        varchar,
  created_at         timestamptz default now(),
  unique (canonical_org_id, domain)
)
```

Reglas duras:

- Una sola fila `VERIFIED` por `canonical_org_id`. Si hay dos, se elige la más
  reciente y se registra el conflicto; no se manda correo con la ambigua.
- `REVOKED` no se borra: se queda como historial.
- Si no hay fila `VERIFIED`, **se cae al remitente de plataforma y se marca
  `NOT_CONFIGURED`** en el envío. No se inventa un dominio.

## 4. El resolvedor y la herencia

```text
resolveEmailIdentity(orgId)
  1. busca tenant_email_domains VERIFIED de ese org
  2. si no hay → RESEND_FROM_EMAIL + marca NOT_CONFIGURED
  3. devuelve { from, fromName, replyTo, source: 'tenant' | 'platform' }
```

Se expone en **dos** sitios, sin duplicar lógica:

1. `ProjectDomainService.buildProjectDomain()` añade un bloque `emailIdentity`.
   Todo lo que ya consume el agregado (developers con API key, portal, TMA) lo
   hereda gratis.
2. Los publicadores de correo (`sendEmail`) reciben `from` resuelto. La firma ya
   lo admite; el cambio es de dónde sale el valor.

Con eso, un tenant nuevo sólo necesita su fila: no se toca código, no se toca
ningún otro tenant.

## 5. Quién autoriza

| Acción | Quién |
|---|---|
| Pedir dominio | el tenant (portal) |
| Verificar | el sistema, con consulta DNS determinista |
| Autorizar un dominio propio | **SUPER_ADMIN** (Marco) |
| Revocar | SUPER_ADMIN |

La verificación no es una promesa del tenant: se hace `dig` de los registros y se
compara. Sin coincidencia, `PENDING` y no se envía.

## 6. Qué comprobar antes de escribir código

```bash
dig +short TXT pandoras.finance            # SPF
dig +short TXT _dmarc.pandoras.finance     # DMARC
dig +short TXT resend._domainkey.pandoras.finance
```

Si `pandoras.finance` no tiene DMARC, el nivel B hereda el problema: un
subdominio sin DMARC propio queda expuesto a suplantación. Ese `dig` es el primer
paso, no el último.

Estado real de esos registros: **NO VERIFICADO** (no se ejecutó desde aquí).

## 7. Para S'Narai, esta semana

```text
paso 1  snarai@pandoras.finance              nivel A, hoy, sin DNS
paso 2  hola@correo.snarai.pandoras.finance  nivel B, cuando salga la 2ª secuencia
paso 3  hola@snarai.mx                       nivel C, etapa estratégica
```

El paso 1 desbloquea el programa de email sin tocar nada más. El paso 2 es el que
deja la herencia resuelta para el resto de tenants.

## 8. Esfuerzo

| Pieza | Tiempo | Estado |
|---|---|---|
| Nivel A (identidad por tenant, sin DNS) | 1 h | **hecho** |
| Tabla + resolvedor + bloque en el agregado | 3 h | tabla y subdominio pendientes |
| Verificación DNS y estados | 2 h | pendiente (nivel B) |
| Pantalla en el portal del tenant | 3 h | pendiente |

## 9. Lo que queda para heredar a tenants (nivel B)

1. Tabla `tenant_email_domains` con estados `PENDING / VERIFIED / REVOKED`.
2. Verificación determinista con `dig` de SPF, DKIM y DMARC del subdominio.
3. Pantalla en el portal para que el tenant **pida** su subdominio.
4. Regla de autorización: sólo SUPER_ADMIN pasa de `PENDING` a `VERIFIED`.
5. Migrar `tenantRuntimeConfig.emailIdentity` a esa tabla (lectura dual durante
   la transición).

Mientras eso no exista, cualquier tenant nuevo se configura igual que S'Narai:
una llave `emailIdentity` en su `tenantRuntimeConfig`, apuntando a un dominio de
la lista `EMAIL_AUTHORIZED_DOMAINS`. Es un alias, no una verificación nueva.
