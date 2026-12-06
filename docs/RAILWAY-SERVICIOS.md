# Railway servicio por servicio (6 dic 2026)

Revisión de sólo lectura. Nada ejecutado.

---

## 1. pandoras-production

| Servicio | Dominio | vCPU / RAM | Origen | Estado | Qué es |
|---|---|---|---|---|---|
| **App B2C** | **app.pandoras.finance** | **1 / 2 GB** | saaspandoras | RUNNING (hoy) | **el dashboard**, corre `cd apps/dashboard && bun run start` |
| IPFS Server | ipfs / rpc.ipfs.pandoras.finance | 0.5 / 0.5 | saaspandoras | RUNNING (hoy) | gateway IPFS |
| Discord Bot | — | 0.5 / 0.5 | saaspandoras | RUNNING (hoy) | bot de comunidad |
| deployer | deployer-production…railway.app | 0.5 / 0.5 | saaspandoras | RUNNING (hoy) | despliegue de protocolo |
| saaspandoras | **ninguno** | 0.5 / 0.5 | saaspandoras | RUNNING (hoy) | servicio sin dominio |
| api_pandoras_miniapp | api-tma.pandoras.finance | 0.5 / 0.5 | pandoras_miniapp | RUNNING (oct) | API del miniapp |
| bullslab-webhooks | — | 0.5 / 0.5 | bullslab-webhooks | RUNNING (oct) | webhooks del Mac Mini |
| Redis | — | 0.5 / 0.5 | imagen | RUNNING | base en memoria |
| Postgres | — | 0.5 / 0.5 | imagen | RUNNING | base de datos |
| Pandoras Finance Bot | — | 0.5 / 0.5 | pandoras_miniapp | **EXITED** (19 nov) | bot apagado |

## 2. pandoras-staging

| Servicio | Estado | Nota |
|---|---|---|
| saaspandoras | RUNNING (12 nov) | |
| deployer | RUNNING (12 nov) | |
| bullslab-webhooks | RUNNING | |
| Postgres / Redis | RUNNING | |
| telegram-bot | **FAILED** (30 jul) | roto hace meses |
| api_pandoras_miniapp | **FAILED** (6 sep) | roto hace meses |

## 3. ForgeFitness

| Servicio | Estado | Origen |
|---|---|---|
| forge_fitness | RUNNING (4 dic) | repo propio |
| social-render | RUNNING (11 nov) | sin repo declarado |
| whatsapp-poller | — | imagen de función |
| Postgres | RUNNING | gestionado |

---

## 4. Los tres hallazgos que importan

### 4.1 El dashboard está dos veces

```text
Vercel → dash.pandoras.finance   (lo que acabamos de desplegar prebuilt)
Railway → app.pandoras.finance   (App B2C, 1 vCPU / 2 GB, el servicio más caro)
```

`App B2C` ejecuta el mismo `apps/dashboard`. Dos preguntas antes de tocar nada:

1. ¿`app.pandoras.finance` debe seguir existiendo como marca separada?
2. Si sí, ¿tiene que correr en Railway o puede ser un alias de Vercel?

Mientras no se decida, **es el gasto fijo más alto de Railway** (2 GB + 1 vCPU, más que cualquier otro servicio).

### 4.2 Hay servicios muertos que siguen contando

- `Pandoras Finance Bot` — EXITED desde el 19 de noviembre.
- `telegram-bot` y `api_pandoras_miniapp` en staging — FAILED desde julio y septiembre.

Un servicio detenido no cobra cómputo, pero sigue en la lista y confunde el diagnóstico. Se eliminan o se archivan.

### 4.3 `saaspandoras` no tiene dominio

Corre en producción, consume 0.5 vCPU / 0.5 GB y no responde a ningún dominio. O es un servicio interno, o es un resto de un deploy anterior.

---

## 5. Decisión propuesta (a confirmar, sin ejecutar)

| Servicio | Auto-deploy en push | Acción |
|---|---|---|
| App B2C | **no** | decidir si se queda; si se queda, `railway up` manual |
| IPFS Server | sí | sigue `main`, build corto |
| Discord Bot | sí | sigue `main`, build corto |
| deployer | sí | sigue `main` |
| saaspandoras (sin dominio) | **no** | revisar y probablemente eliminar |
| api_pandoras_miniapp | sí | otro repo, no lo toca nuestro push |
| bullslab-webhooks | sí | otro repo |
| Pandoras Finance Bot | — | eliminar (EXITED) |
| staging · telegram-bot | — | eliminar (FAILED) |
| staging · api_pandoras_miniapp | — | eliminar (FAILED) |
| ForgeFitness | — | ver `MENSAJE-FORGE-DEPLOYS.md`; su repo es aparte |

Con esto, un push nuestro dispararía **3 servicios** (IPFS, Discord, deployer) en vez de 5, y ninguno de ellos es el caro.

## 6. Por qué el auto-deploy no es el problema en Railway

Railway cobra uso (vCPU/RAM) de contenedores que corren minutos, no horas de CPU como Vercel. El problema de los 79 h fue el build del dashboard en Vercel con `--concurrency=1` en una máquina grande; en Railway no existe ese multiplicador.

Por eso la regla de Railway puede ser más laxa: **auto-deploy sí, pero con push deliberado**, y manual sólo para el servicio caro.

---

## 7. Ejecutado el 6 dic

| Acción | Servicio | Resultado |
|---|---|---|
| Pausar servicio | **App B2C** | detenido (`Failed`), `app.pandoras.finance` responde 404 |
| Desconectar origen | **App B2C** | `source.repo = null`; ya no se redespliega con cada push |
| Resto de servicios | — | intactos, siguen en `main` con auto-deploy |

Estado después de la intervención:

```text
Online:     api_pandoras_miniapp · Discord Bot · deployer · IPFS Server
            Redis · Postgres
Sleeping:   saaspandoras · bullslab-webhooks   (normal: despiertan con la petición)
Pausado:    App B2C                            (se reanuda con railway redeploy)
Detenidos:  Pandoras Finance Bot (Completed)
```

`dash.pandoras.finance` y `www.pbox.dev` siguen en 200.

Para reanudar App B2C cuando se necesite:

```bash
railway link -p pandoras-production -e production -s "App B2C"
railway service source connect --repo delBull/saaspandoras --branch main --service "App B2C"
railway redeploy
```
