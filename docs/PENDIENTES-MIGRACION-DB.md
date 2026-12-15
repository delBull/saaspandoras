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
