# GitHub, CI en la nube y migración a Rust

Decisiones tecnológicas al 5 dic 2026. Sin deploy.

---

# 1. ¿GitHub, o git propio?

## Inventario real

```text
Cuenta Vercel "deltoros-projects": 20+ proyectos
Repos: monorepo principal (10 apps, 26 paquetes) + proyectos sueltos
GitHub CLI: autenticado (cuenta donaldmatute8-stack, scope repo)
```

Cada proyecto Vercel conectado al mismo repo **construye en cada push**. Ese es el
coste, no GitHub.

## Comparación

| Criterio | GitHub (actual) | Git propio (Forgejo/Gitea) |
|---|---|---|
| Coste | $0 (privados ilimitados) | VPS $5-10/mes + backups |
| Actions / CI | 2.000 min/mes privado, 3.000 Pro | runner propio: tu CPU, tu tiempo |
| Secrets, environments | sí | sí |
| Cron / schedules | sí, gratis | sí, pero corre en tu runner |
| PRs, protección de rama | sí | sí |
| Mantenimiento | ninguno | actualizaciones, backups, TLS, monitoring |
| Riesgo de dependencia | bajo (se puede espejar) | bajo |
| Coste de migrar ahora | 0 | días de trabajo + operación mensual |

## Veredicto

**Quedarse en GitHub.** No es la fuente del gasto y nos da justo la pieza que
falta: un cron en la nube gratis para publicar contenido sin la Mac.

Migrar a git propio tendría sentido si: (a) hubiera que aislar código por
cliente con garantías contractuales, (b) GitHub empezara a cobrar por lo que hoy
usamos, o (c) necesitáramos runners con hardware propio para builds de +30 min.
Ninguna de las tres es cierta hoy.

**Revisión:** al cerrar el ciclo de web3, o si el CI gratuito se agota dos meses
seguidos. Se puede espejar a un Forgejo sin migrar de golpe: mismo remoto, dos
destinos.

## Lo que sí hay que arreglar en GitHub

1. **Menos proyectos Vercel por repo.** Un proyecto por app multiplica builds.
2. **Un workflow de publicación** (ver §3): reemplaza a la Mac.
3. **Secrets ordenados**: IG, Blob, WhatsApp, Telegram. Hoy viven en `.env.local`.
4. **Protección de `main`** si se va a trabajar con ramas.

---

# 2. Migración a Rust

Rust no es un fin: es una forma de bajar coste de ejecución y de tener piezas que
no fallan en silencio. El dashboard no se migra.

## Qué se migra y qué no

| Pieza | ¿Rust? | Por qué |
|---|---|---|
| Publicador de contenido (IG/X/Discord) | **sí** | proceso corto, red y reintentos; hoy es Python + cron |
| Scrapers y colección de listas | **sí** | parseo, concurrencia, tolerancia a fallos |
| Métricas e ingesta de insights | **sí** | mucho volumen, cálculo simple |
| Motor de re-enganche / secuencias | **sí** | estado, tiempos, idempotencia |
| API pública de alto tráfico | después | primero medir; axum cuando duela |
| Dashboard / portales Next.js | **no** | es UI; reescribir no paga |
| Hermes (razonamiento) | **no** | es TypeScript y LLM; se queda |

## Stack propuesto

```text
axum        HTTP
tokio       runtime
sqlx        Postgres, consultas verificadas en compilación
serde       JSON
tracing     logs estructurados
```

Nada de ORM pesado. Migraciones con `sqlx migrate`.

## Fases

| Fase | Qué | Criterio de salida |
|---|---|---|
| 0 | Documentar contratos (tablas, endpoints, límites) | contratos congelados escritos |
| 1 | Publicador: lee cola, sube, publica, registra | una semana publicando sin la Mac y sin hueco |
| 2 | Métricas: ingesta diaria por `media_id` | mismo dato que Graph, sin huecos |
| 3 | Re-enganche: máquina de estados | se detiene solo en respuesta/opt-out/handoff |
| 4 | Scrapers | listas actualizadas con trazabilidad de origen |
| 5 | API de lectura | p95 menor que hoy, sin cambiar contratos |

## Reglas de la migración

- Nada se reescribe sin test que falle si el comportamiento cambia.
- Coexistencia: Rust y TypeScript hablan por HTTP o por la misma base; nunca dos
  fuentes de verdad.
- Cada fase entra con feature flag y se puede volver atrás.
- Si una fase no baja coste ni elimina una clase de fallo, no se hace.

## Coste esperado

El ahorro no viene del lenguaje: viene de **sacar procesos de funciones
serverless**. Un publicador en Rust corriendo 2 minutos al día cuesta céntimos
frente a los ciclos de arranque en frío de Vercel.

---

# 3. Publicación en la nube (reemplazo de la Mac)

## Lo que hay hoy

`scripts/publish_schedule.py` corre en local, con los archivos en `out/`. Si la
máquina duerme, no se publica y nadie se entera.

## Lo que se propone

```text
local (una vez)                    nube (cada 15 min)
  subir video/portada a Blob   →   manifest con URLs públicas
  generar manifiesto           →   cron lee manifiesto
                                   crea contenedor en Meta
                                   publica y registra permalink
```

El manifiesto es un JSON pequeño; **los archivos no viajan**. GitHub Actions
ejecuta el publicador con los secrets del repo.

## Secretos necesarios en el repo

```text
META_IG_ACCESS_TOKEN_SNARAI
IG_USER_ID
BLOB_READ_WRITE_TOKEN   (sólo para el paso local)
CRON_SECRET             (si se expone por HTTP)
```

## Ventajas

- No depende de ninguna Mac encendida.
- No gasta build de Vercel: Actions es gratis en este volumen.
- Idempotente por `(serie, fecha)`: si ya publicó, no repite.
- Deja rastro en el repo (log del run) y avisa por Telegram si falla.

## Estado

Diseño listo. Implementación pendiente de: manifiesto con URLs, workflow, y los
secrets cargados. Es la primera pieza de la fase 1 de Rust si se migra después.

---

# 4. Decisión sobre Rust (5 dic 2026)

**Se migra después de cerrar las redes de todos los proyectos, no antes.**

Razón: el publicador que acabo de montar en Actions resuelve el problema de hoy
(publicar sin la Mac) con ~200 líneas de Python que ya corren. Reescribirlo en
Rust ahora significa mantener dos publicadores mientras IG se está cerrando, y
el contrato de publicación todavía va a cambiar cuando entre la tabla
`content_publications`.

## Disparador para arrancar la fase 1

Se empieza cuando se cumpla **una** de estas:

```text
1. IG cerrado (4 semanas sin huecos + medición corriendo + flujo sin fugas)
2. el publicador en Python falle dos veces por la misma razón
3. el volumen pase de 100 piezas/mes o de 3 redes activas
```

## Qué se hace primero

```text
fase 1  publicador    (lee la cola, sube, publica, registra)
fase 2  métricas      (ingesta diaria por media_id)
fase 3  re-enganche   (máquina de estados con límites duros)
fase 4  scrapers      (listas con trazabilidad de origen)
```

La fase 1 es la más rentable: quita el proceso de la nube de Vercel y de la Mac,
y es la que menos superficie de cambio tiene.

## Lo que no se toca

Dashboard, portales, Hermes. Reescibir UI en Rust no baja ningún coste.

## Estimación

Una fase por iteración, con test que falle si cambia el comportamiento. La fase 1
es de días, no de semanas.
