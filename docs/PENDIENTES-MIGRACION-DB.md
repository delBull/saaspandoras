# Migración de bases · lo que queda pendiente

**Corte hecho:** 15 de diciembre de 2026 · **Verificación pendiente:** viernes 18 de diciembre

---

## 1 · La cita del viernes 18

Queda **una sola cosa por verificar** antes de dar la migración por cerrada:

| Proyecto de Vercel | Qué revisar |
|---|---|
| `panel` | si sigue leyendo alguna base de la org vieja |
| `arkapp` | igual |
| `subscribe-arkapp` | igual |

Son tres proyectos que no desplegué y cuyo `DATABASE_URL` no pude leer (Vercel no deja leer los valores marcados como sensibles). La forma de saberlo sin adivinar es mirar si la **org vieja de Vercel** registra actividad después del 15 de diciembre.

### El chequeo, el viernes 18

```text
1. API de Neon → org-jolly-band-13504881
   mirar compute_time_seconds y la fecha de la última operación
   de cada proyecto

2. si el cómputo NO se movió desde el 15 dic  → nadie las usa   → borrar la org
   si algún proyecto se movió                  → ese proyecto sigue en uso
                                                 → identificar cuál y migrarlo

3. sólo con eso resuelto se desvincula la integración de Vercel
```

---

## 2 · Estado al cierre del 15 de diciembre

### Bases

```
org-fancy-snow-94745580   "Pandora's" (plan pagado)     1 proyecto    neon-pandoras-main
org-misty-haze-81873488   "deltoro" (plan gratuito)    23 proyectos   todo lo demás
org-jolly-band-13504881   "Vercel" (vieja, sólo lectura) 23 proyectos  ROLLBACK — no tocar
```

Todas las copias verificadas con `count(*)` exacto contra su origen.

### Aplicaciones desplegadas sobre las bases nuevas

```
dash.pandoras.finance      200
nexus.pandoras.finance     200
narai-web.vercel.app       200
harmonyearth.me            200
```

### Railway · 11 variables, todas con las bases nuevas

```
pandoras-production      App B2C · deployer · saaspandoras
Harmony-web              harmonyark
Nutrios                  @nutrios/api
pandoras-staging         saaspandoras · deployer
Poly Bot                 Polymarketwar Bot
beneficial-manifestation focusbot
lively-mindfulness       dsstradingbot
pleasant-art             backend
```

Verificado: **0 variables de Railway apuntando a una base vieja.**

### Locales · 0 archivos pendientes

Se actualizaron 25 archivos `.env` entre los dos checkouts, incluidos `PGHOST`, `PGHOST_UNPOOLED` y `POSTGRES_HOST` —que no son URLs completas y por eso se escaparon en la primera pasada—. Cada archivo modificado dejó su `.bak-2026-12-15` con el valor anterior.

---

## 3 · El defecto que hay que recordar

Al restaurar un volcado de PostgreSQL 18, la base queda con **`search_path` vacío**. Cualquier consulta con nombres sin calificar falla con `relation "users" does not exist`, aunque la tabla exista en `public`.

Y hay una segunda capa: **el pooler de Neon conserva las conexiones con el valor viejo**. Arreglar la base no basta.

```
1.  ALTER DATABASE neondb SET search_path TO "$user", public;
2.  reiniciar el cómputo del proyecto   → el pooler reconecta con el ajuste nuevo
```

Esto costó un 404 en producción el 15 de diciembre. Cualquier restauración futura debe hacer los dos pasos.

---

## 4 · Lo que NO se toca sin decisión

```
· la org vieja de Vercel        es el rollback · se borra después del 18
· la integración Neon/Vercel    se desvincula después del 18, no antes
· ark-platform                  vive en la org gratuita y se queda ahí
```

### `api_pandoras_miniapp` · se queda como está, y hay que saber por qué

Es el único servicio de `pandoras-production` que **no** usa Neon:

```
api_pandoras_miniapp   DATABASE_URL → postgres.railway.internal:5432
```

Vive en el **Postgres de Railway**, que ya está pagado dentro del proyecto. No entra
en la migración de Neon y así se queda por decisión del dueño (15 dic 2026).

**Riesgo conocido y aceptado:** esa base no tiene respaldo. Neon daba PITR
administrado; ésta no tiene nada. Si algún día se cae el servicio Postgres de
Railway, no hay copia. No se toca ahora, pero queda anotado.

### `dsstradingbot` · eliminado por completo

```
Railway   servicio dsstradingbot borrado
Railway   proyecto lively-mindfulness borrado (quedó vacío)
Neon      proyecto neon-dsstradingbot borrado
Vercel    no existía
respaldo  neon-backups-2026-12-15/neon-dsstradingbot.dump · 17 KB · 24 filas
```

### Servicios en pausa en Railway

```
Nutrios / @nutrios/api                    SLEEPING
Poly Bot / Polymarketwar Bot              sin despliegue (retirado a mano)
beneficial-manifestation / focusbot       CRASHED   ← caído, no pausado
pleasant-art / backend                    FAILED    ← caído, no pausado
```

Los cuatro sin cómputo. Los dos últimos no están limpios: sus despliegues murieron
solos, así que al revivirlos arrancarán de un estado roto.

---

## 5 · Después del 18

```
1. retirar la org vieja de Vercel
2. desvincular la integración de Neon (recién entonces)
3. arrancar la depuración del estudio de contenido
```

La depuración del estudio se aplazó a propósito: no conviene mover dos cosas a la vez.

---

## 6 · Corte del 21 de diciembre (sólo lectura)

No se desvinculó nada, no se borró nada y no se cambió ningún plan. Esta
sección deja el estado verificado y el orden seguro para cuando se autorice.

### Los tres proyectos del pendiente

`panel`, `arkapp` y `subscribe-arkapp` **no tienen ninguna variable de base de
datos** en Vercel (revisadas las claves de entorno con la API: 0 variables
`DATABASE_URL` / `POSTGRES_*` / `NEON_*`). No consumen Neon; el pendiente del
punto 1 queda resuelto.

### Dónde está corriendo el dashboard

`.env.production` del dashboard apunta a
`ep-floral-tooth-av6lvxq-pooler.c-11.us-east-1.aws.neon.tech`, que es
`spring-scene-32778740` (`neon-pandoras-main`, `org-fancy-snow-94745580`, plan
`launch`). La producción del dashboard ya usa la org pagada propia.

### La org vieja sigue con actividad

`org-jolly-band-13504881` ("Vercel: deltoro's projects", plan `launch`) no está
inactiva. Última actividad por proyecto (compute):

| Proyecto | Id | Última actividad | Compute acumulado |
|---|---|---|---|
| `pandoras-staging` | `cool-brook-81022227` | 2026-12-21T16:23:14Z | 95.18 CU-h |
| `neon-pandoras-main` | `billowing-dream-79963307` | 2026-12-18T21:12:31Z | 93.56 CU-h |
| `neon-harmony-web` | `delicate-rain-88847190` | 2026-12-15T21:36:31Z | 37.77 CU-h |

Total del periodo: 231.98 CU-h · **$24.80** acumulados (consumo de la
integración Neon en Vercel). Los tres proyectos de arriba concentran ~97.6%
del cómputo.

### Sospechosos de mantener vivo el consumo (inferencia, no verificado)

Los valores `sensitive` no se pueden leer desde CLI/API, así que no se pudo
probar qué variable apunta a qué host. Lo que sí se verificó es que quedaron
variables de DB sin rotar desde antes del 15 dic:

- `pandoras-dashboard`: `DATABASE_URL` de **preview** (creada 2026-03-22) y de
  **preview+development** (creada 2025-11-17). La de producción se rotó el
  2026-12-15.
- `saaspandoras`: `DATABASE_URL` de **preview** (creada 2026-07-24). La de
  producción se rotó el 2026-12-18.
- Otros proyectos con variables de DB anteriores al 15 dic sin rotar:
  `pandoras-academy`, `aztecaz-dash`, `pandoras-minter`, `rabbitty`,
  `telegram-miniapp`, `booker_os`, `agod-ai`, `agodhome`. Host real:
  **UNKNOWN** (puede no ser Neon).

### Recursos de la integración

21 recursos Neon en la integración de Vercel; 11 vinculados a proyectos
(`part-vault`, `harmonyark`, `nutri-os`, `narai-web`, `aztecaz`, `altaria`,
`autofintech-frontend`, `paz-donation`, `agod-minter`) y 10 sin proyecto
vinculado (`dash-pandoras`, `neon-pandoras-main`, `neon-polybot`,
`neon-staging-pandoras`, `neon-shoppinglist`, `pandoras-staging`,
`PandorasApplicants`, `saas-pandoras`, `agod-anarquia`, `anarquia-base`).

`org-misty-haze-81873488` ("deltoro", plan `free`) tiene 21 proyectos
duplicados creados el 15 dic; algunos siguen activos (`bold-grass-04719628`
ark-platform, `orange-violet-94265695` pandoras-staging,
`lingering-sound-67849445` neon-harmony-web).

### Orden seguro propuesto (NO ejecutado)

```
1. Rotar/limpiar las variables preview/development de pandoras-dashboard y saaspandoras
   hacia las bases nuevas; revisar los demás proyectos con envs viejas.
2. Confirmar en Neon que desaparece la actividad de la org vieja durante 48-72 h.
3. Desvincular los recursos de la integración que apunten a la org vieja
   (`vercel integration-resource disconnect ...`) y bajar el plan de la integración.
4. Mantener org-jolly-band como rollback; borrarla sólo después de la ventana
   de observación y con autorización explícita.
```

Notas de ejecución: en la org gestionada por Vercel, `DELETE /projects` de la
API de Neon responde 404 `organization is managed by Vercel`; la salida es la
integración de Vercel / Neon Console, no un borrado directo por API. No se
ejecutó ningún comando destructivo.

---

## 7 · Ejecución del 21 de diciembre (tarde)

Autorizado por el dueño en la misma sesión. Resumen de lo que **sí** se hizo:

- Se actualizaron los entornos de Vercel que todavía tomaban variables de la
  integración vieja (`harmonyark`, `narai-web`, `paz-donation`, `altaria`,
  `aztecaz`, `agod-minter`, `autofintech-frontend`, `part-vault`, `nutri-os`)
  a variables manuales apuntando a las copias nuevas. También se corrigieron
  los previews de `pandoras-dashboard` y `saaspandoras`, `pandoras-academy`
  (a la base pagada `spring-scene-32778740`) y `aztecaz-dash` (a la copia free).
- Se eliminaron los 21 recursos de la integración Neon en Vercel y se
  desinstaló la integración `neon` del equipo. La org antigua
  `org-jolly-band-13504881` ya no aparece en `neonctl orgs list` y tiene 0
  proyectos.
- Respaldos adicionales de los proyectos viejos que no tenían dump reciente en
  `/Users/Marco/Documents/Company/Crypto/Pandoras/Infra/neon-backups-2026-12-21/`.
- Se transfirieron a la org pagada `org-fancy-snow-94745580` (Launch) los
  proyectos de producción que estaban en la org free: `neon-harmony-web`
  (Harmony/Ark), `ark-platform` (Ark) y `pandoras-staging` (staging de
  Pandora's). La org pagada queda con 4 proyectos:
  `neon-pandoras-main`, `neon-harmony-web`, `ark-platform` y
  `pandoras-staging`.
- Endpoints ajustados: `neon-pandoras-main` de 1 CU fijo a 0.25–1 CU;
  `neon-harmony-web` y `pandoras-staging` a 0.25–1 CU; `ark-platform` a
  0.25 CU fijo; todos con `suspend_timeout_seconds = 300`.
- La org free `org-misty-haze-81873488` conserva las 18 bases de proyectos no
  productivos (paz-donation, aztecaz, altaria, autofintech, part-vault,
  nutri-os, narai, etc.); ninguna de sus variables viene ya de la integración.
- Sigue sin tocarse `api_pandoras_miniapp` (Postgres de Railway) ni las bases
  de Rabbitty (org Neon propia, Launch pagado) ni Forge (Postgres de Railway).
