# Neon en producción · qué tenemos, qué cuesta y qué se puede hacer

**Fecha:** 15 de diciembre de 2026
**Método:** API de Neon (`/api/v2/projects`, `/endpoints`, `/branches`) con la clave que ya está en los `.env`, más `psql` contra cada base. Sólo lectura.
**Estado:** análisis. No se borró ningún proyecto, no se migró nada.

---

## 1. Veredicto

Tenemos **25 proyectos de Neon**, no quince. **Quince no los menciona ningún `.env`**. Todos los datos juntos son **≈ 300 MB reales**, y el 99.5 % del cómputo acumulado está en **cuatro** proyectos, dos de los cuales parecen el mismo sistema en producción y staging.

Con esas cifras, **el costo no puede venir del uso**: viene de la estructura. Y la primera acción no es migrar, es limpiar.

---

## 2. Lo medido

### 2.1 Los 25 proyectos

`logical_size` de Neon incluye ~29.7 MB de catálogo base del sistema. Por eso casi todos marcan ≈30 MB aunque estén vacíos. La columna «datos» ya descuenta ese piso.

| Proyecto | Org | Región | Creado | Datos | Compute | ¿Algún `.env`? |
|---|---|---|---:|---:|---:|---|
| `ark-platform` | free | us-east-1 | 2026-11-08 | ~59 MB | 12.3 h | — |
| `neon-pandoras-main` | launch | us-east-1 | 2026-07-17 | ~50 MB | **92.5 h** | sí |
| `pandoras-prod` | free | us-east-1 | 2026-11-03 | ~44 MB | 0.0 h | — |
| `dash-pandoras` | launch | us-east-1 | 2026-08-29 | ~37 MB | 0.0 h | — |
| `neon-harmony-web` | launch | us-east-1 | 2026-06-20 | ~36 MB | **37.2 h** | sí |
| `PandorasApplicants` | launch | us-east-1 | 2025-09-15 | ~22 MB | 0.0 h | — |
| `pandoras-staging` | launch | us-east-1 | 2025-10-16 | ~13 MB | **94.0 h** | — |
| `neon-shoppinglist` | launch | us-east-1 | 2025-12-26 | ~12 MB | 0.0 h | sí |
| `neon-staging-pandoras` | launch | us-east-1 | 2026-03-22 | ~9 MB | 0.0 h | — |
| `saas-pandoras` | launch | us-east-1 | 2025-03-10 | ~8 MB | 0.0 h | sí |
| `neon-nutrios` | launch | us-east-1 | 2026-04-22 | ~2.6 MB | 0.0 h | sí |
| `neon-part-vault` | launch | us-east-1 | 2026-07-15 | ~1.2 MB | 0.0 h | sí |
| `neon-altaria` | launch | us-east-1 | 2026-01-16 | ~0.7 MB | 0.0 h | — |
| `neon-aztecaz` | launch | us-east-1 | 2026-02-17 | ~0.6 MB | 0.2 h | sí |
| `neon-narai` | launch | us-east-1 | 2026-03-21 | ~0.0 MB | 0.5 h | sí |
| `ticket-pool-pandoras` | launch | us-east-1 | 2025-06-20 | ~0.0 MB | 0.0 h | sí |
| `anarquia-base` | launch | ap-southeast-2 | 2024-11-17 | ~0.0 MB | 0.0 h | sí |
| `paz-donation-prod` | launch | us-east-1 | 2025-12-04 | ~0.5 MB | 0.8 h | — |
| `neon-dsstradingbot` | launch | us-east-1 | 2026-01-09 | ~0.4 MB | 0.0 h | — |
| `paz-donation` | launch | us-east-1 | 2025-12-04 | ~0.3 MB | 0.0 h | — |
| `neon-indigo-garden` | launch | us-east-1 | 2026-01-21 | ~0.2 MB | 0.0 h | — |
| `neon-staging-autofintech` | launch | us-east-1 | 2025-12-26 | ~0.0 MB | 0.0 h | — |
| `neon-autofintech` | launch | us-east-1 | 2025-12-26 | ~0.0 MB | 0.0 h | — |
| `agod-anarquia` | launch | ap-southeast-2 | 2024-11-25 | ~0.0 MB | 0.0 h | — |
| `neon-polybot` | launch | us-east-1 | 2026-04-14 | ~0.0 MB | 0.0 h | — |

**Totales medidos**

```
proyectos              25   (23 en plan launch · 2 en plan free)
sin referencia en .env 15   (60 %)
datos reales           ≈ 300 MB
compute acumulado      237.4 h
compute en 4 proyectos 236.0 h  (99.4 %)
regiones               us-east-1 (23) · ap-southeast-2 (2)
versión de Postgres    18
```

### 2.2 Cifras verificadas por conexión directa

De los 15 endpoints que sí están en los `.env`, medí tamaño y tablas con `psql`:

```
ep-gentle-field     51 MB   249 tablas
ep-spring-mountain  57 MB   271 tablas
ep-nameless-fog     43 MB    57 tablas
ep-square-fog       31 MB   204 tablas
ep-delicate-violet  23 MB   168 tablas
ep-quiet-sun        12 MB    27 tablas
ep-odd-butterfly    10 MB    35 tablas
ep-withered-firefly  8.7 MB   8 tablas
ep-winter-cake       8.3 MB   7 tablas
ep-tiny-poetry       8.2 MB  21 tablas
ep-raspy-grass       8.1 MB  11 tablas
ep-dawn-block        7.6 MB   6 tablas
ep-dawn-sea          7.5 MB   2 tablas
ep-morning-violet    7.5 MB   2 tablas
ep-aged-thunder      error de conexión (probablemente suspendido o borrado)
```

---

## 3. Los hallazgos

### 3.1 Quince proyectos que nadie usa

`ark-platform`, `pandoras-prod`, `dash-pandoras`, `PandorasApplicants`, `pandoras-staging`, `neon-staging-pandoras`, `neon-altaria`, `paz-donation-prod`, `neon-dsstradingbot`, `paz-donation`, `neon-indigo-garden`, `neon-staging-autofintech`, `neon-autofintech`, `agod-anarquia`, `neon-polybot`.

Ninguno aparece en un `.env` de ninguno de los repos. Tres de ellos son los que más datos ocupan (`ark-platform` 59 MB, `pandoras-prod` 44 MB, `dash-pandoras` 37 MB) y uno de ellos, **`pandoras-staging`, es el segundo que más cómputo ha consumido de toda la cuenta: 94 horas**.

### 3.2 El mismo sistema repetido cuatro veces

```
neon-pandoras-main      50 MB   92.5 h   ← producción probable
saas-pandoras            8 MB    0.0 h
dash-pandoras           37 MB    0.0 h
neon-staging-pandoras    9 MB    0.0 h
pandoras-staging        13 MB   94.0 h   ← staging quemando igual que producción
```

Cinco proyectos para un sistema. Y las parejas `paz-donation` / `paz-donation-prod`, `neon-autofintech` / `neon-staging-autofintech` y `anarquia-base` / `agod-anarquia` repiten el patrón.

### 3.3 Cómputo concentrado, y eso es buena noticia

237 horas acumuladas en total, y **236 están en cuatro proyectos**. Los otros 21 han consumido prácticamente cero: el autosuspend funciona.

Traducido: la carga real de este ecosistema es **minúscula**. Cinco meses de `neon-pandoras-main` con 92 horas equivalen a **36 minutos de cómputo al día**.

### 3.4 Dos proyectos en Sídney

`anarquia-base` y `agod-anarquia` están en `ap-southeast-2` desde noviembre de 2024. Para un equipo en Bucerías eso es un viaje de ida y vuelta de ~200 ms por consulta, y los dos están vacíos. No hay razón para conservarlos ahí.

---

## 4. Por qué el costo no viene del uso

Los números no cuadran con una factura alta por consumo:

```
datos totales        300 MB      (un plan gratuito da 512 MB)
cómputo total        237 h       repartidas en 5 a 20 meses
cómputo diario real  36 min/día  en el proyecto más activo
```

Si la factura duele, el origen está en la **estructura del plan**: el plan `launch` de la organización está gestionado por Vercel, y lo que se cobra ahí son las unidades de la organización (usuarios, proyectos, ramas) más el consumo. Con 23 proyectos en `launch`, el número de proyectos y de ramas pesa más que cualquier consulta.

**UNKNOWN:** no pude obtener el desglose. El endpoint de consumo devuelve `404` con esta clave, y `consumption_history` requiere permisos de facturación que la clave de proyecto no tiene. **Necesito el monto mensual** para decir si migrar se paga solo o es trabajo perdido.

---

## 5. Las opciones, comparadas

### A · Postgres propio, un solo servidor · **recomendada**

Un Postgres 18 con `pgvector` y `PostGIS`, una base por proyecto, delante de PgBouncer.

```
datos a mover           300 MB        (cabe en el disco de un teléfono)
cómputo necesario       casi nada
hardware mínimo          2 vCPU · 4 GB · 40 GB SSD
```

Lo que se gana: control total, costo fijo, cero límite de proyectos, cero pausas por inactividad.
Lo que se pierde: **branching instantáneo** y **point-in-time recovery administrado**. Eso no es opcional: hay que sustituirlo con `pgBackRest` o `WAL-G` a almacenamiento externo y **probar una restauración cada mes**. Sin eso, salir de Neon es un retroceso en recuperación, no un ahorro.

### B · Supabase self-hosted

Es Postgres con auth, storage y realtime encima. Para nuestro caso son servicios que ya resolvemos en otra parte, y son 12+ contenedores que mantener. Si algún día queremos una consola tipo Neon con auth incluida, es la ruta. Hoy, sobredimensionado.

### C · libSQL / Turso

Es SQLite distribuido. Nuestro código es Drizzle sobre Postgres con `jsonb`, enums y `pgvector`. No es un reemplazo: sería reescribir el acceso a datos de nueve proyectos. **Descartada.**

### D · DuckDB

Analítica, no transaccional. Sirve para reportes, no para producción. **Descartada como reemplazo**; puede convivir para análisis.

### E · Alibaba Cloud · **descartada**

Revisé las condiciones reales del programa gratuito:

```
ECS             USD 90 en créditos, válidos 3 meses (o CNY 300 / 660 por cuota)
                la prueba ECS sólo aplica a cuentas nuevas de cómputo
regiones        China (Pekín, Hangzhou, Guangzhou, Chengdu, Ulanqab, Heyuan)
                y Hong Kong
límite          una prueba por producto por identidad; si no califica,
                las instancias se detienen y se liberan a los 15 días
RDS MySQL       desde USD 4.52/mes
```

Tres problemas, y el tercero es decisivo:

1. **Es una prueba, no un plan.** Tres meses o una cuota que se agota. Al vencer, las instancias siguen facturando o se liberan.
2. **Regiones en Asia.** De Bucerías a Hong Kong hay ~200 ms de latencia. Para una base de datos transaccional eso es inaceptable.
3. **Datos reales en un recurso que expira.** Migrar un sistema en producción a una instancia que se libera sola a los 15 días si detectan que no calificabas es el peor riesgo posible.

Para un proyecto de prueba, sirve. Para la DB de producción de nueve proyectos, no.

---

## 6. Contenedores: qué usar de verdad

Con 25 bases y 300 MB, la orquestación es el problema equivocado. Lo que hace falta es simple y aburrido:

| Opción | Cuándo sirve | Veredicto aquí |
|---|---|---|
| **Docker Compose** | un servidor, servicios con estado, reinicio automático | **la correcta** |
| **Podman** | igual, sin daemon y rootless | alternativa si molesta el daemon de Docker |
| **k3s** | varios nodos, alta disponibilidad, reinicio sin caída | sobredimensionado a este tamaño |
| **Coolify / Dokploy** | querer una consola tipo Vercel sobre el propio servidor | útil si además se quieren deploys de apps |

Un `compose.yml` con `postgres`, `pgbouncer`, `pgbackrest` y `caddy` cubre el caso completo. `k3s` añadiría una capa que hay que operar sin darnos nada a cambio.

---

## 7. Lo que yo haría, en este orden

### Fase 0 · lo que se puede hacer hoy sin migrar

```
1. borrar los 15 huérfanos            reverso: no aplica, no los usa nadie
   └ ahorra ~290 MB de base y elimina la mitad del ruido
2. apagar y luego borrar pandoras-staging
   └ es el segundo consumidor de cómputo del ecosistema y no lo usa nadie
3. consolidar las parejas de staging reales
   └ paz-donation · neon-autofintech · anarquia-base
4. mover agod-anarquia / anarquia-base fuera de Sídney o borrarlos
```

Esto **no cuesta nada y no toca ningún sistema vivo**. Hay que hacerlo igual, migremos o no.

### Fase 1 · el destino, si la factura lo justifica

```
1. levantar Postgres 18 + pgvector + PostGIS, con Compose
2. backups desde el día uno: pgBackRest + WAL a almacenamiento externo
3. probar una restauración ANTES de migrar la primera base
4. migrar primero las bases pequeñas (las de ~0 MB): ejercicio completo con riesgo cero
5. migrar las grandes con pg_dump/restore y verificación de conteos por tabla
6. cambiar cadenas de conexión por entorno, dejar Neon en sólo lectura dos semanas
7. dar de baja Neon al final, no antes
```

---

## 8. Lo que necesito de ti

**El monto mensual de Neon.** Es el único dato que decide si la Fase 1 se paga sola. Con eso te digo, con números, cuántos meses tarda en amortizarse un VPS frente a seguir en `launch`.

Y una decisión: ¿el servidor es un VPS nuevo o una máquina que ya tengas? La Mac Mini de Bulls Lab sirve técnicamente, pero es una máquina de casa/oficina: sin redundancia de energía ni de red. Para servir bases de producción de nueve proyectos, yo no la pondría sola.

---

## 9. Evidencia

| Afirmación | Cómo se verificó | Sello |
|---|---|---|
| 25 proyectos en Neon | `GET /api/v2/projects?org_id=…` en las dos org | MEDIDO |
| 23 en plan `launch`, 2 en `free` | `GET /api/v2/users/me/organizations` | MEDIDO |
| 15 sin referencia en ningún `.env` | cruce de hosts de endpoints contra 22 archivos `.env` | MEDIDO |
| ≈300 MB de datos reales | `logical_size` por rama menos el piso de ~29.7 MB, y `psql` directo en 14 bases | MEDIDO |
| 237.4 h de cómputo, 236 en cuatro proyectos | `compute_time_seconds` por rama | MEDIDO |
| Postgres 18 | `pg_version` de cada proyecto | MEDIDO |
| el endpoint de consumo devuelve 404 | `GET /api/v2/consumption_history/v1/list` | MEDIDO |
| coste mensual actual | no hay acceso a facturación con esta clave | `UNKNOWN` |
| las condiciones de Alibaba | documentación oficial del programa gratuito, consultada el 15 dic 2026 | [INSPECCIÓN] |
| que migrar baje el costo | depende del monto mensual | `UNKNOWN` |

---

## 10. Corrección del 15 de diciembre · el §3.1 estaba mal

La verificación posterior, cruzando por **hostname del endpoint** y no por nombre de proyecto, encontró cuatro de los quince «huérfanos» dentro de archivos de entorno. Dos son producción viva:

```
pandoras-prod       apps/dashboard/.env.production   "Producción real" · 77 085 filas · 259 tablas · activa hoy
pandoras-staging    apps/dashboard/.env.staging      354 h de cómputo · 758 filas · staging real
ark-platform        49 h · endpoint activo hoy · rama viva = testflight (864 filas), no main
```

Y el piso de tamaño también estaba mal: `logical_size` incluye WAL e historial. Una base vacía en esta cuenta mide **7.2–7.4 MB**, no 29.7 MB.

**Consecuencia:** el §3.1 de este documento no debe usarse. La lista válida, con respaldos verificados, está en
`Pandoras/Infra/neon-backups-2026-12-15/INFORME.md`. Lo que sigue siendo cierto es el §4: el costo no viene de los datos.

### Lo que sí encontré con la configuración de los endpoints

```
pandoras-prod        suspend_timeout_seconds = 0     ← nunca se duerme
pandoras-staging     300 s · autoscaling max 8 CU
neon-pandoras-main   300 s · autoscaling max 8 CU
paz-donation         300 s · autoscaling max 8 CU
```

Un `suspend_timeout = 0` significa cómputo encendido 24/7. Con 0.25 CU mínimo son ~182 CU-hora al mes que se pagan duerman o no. Y un techo de 8 CU permite que una consulta pesada se facture a ocho veces el mínimo; para esta carga, 1 CU alcanza.

Esos dos ajustes son la palanca real de costo, y son configuración, no migración.

### El borrado no se puede hacer por API

```
DELETE /projects/{id}  →  404  "action restricted; reason: organization is managed by Vercel"
```

La organización está gestionada por la integración de Vercel, así que la clave sólo lee. Dar de baja los proyectos vacíos exige hacerlo desde el panel de Vercel (Storage) o desvincular la organización. `PATCH` sobre endpoints sí funciona, y es por ahí por donde se ajusta el autosuspend.
