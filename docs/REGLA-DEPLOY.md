# Regla dura de deploy

Aplica a **todos** los proyectos del equipo `deltoros-projects`: Pandora's,
S'Narai, Forge y los demás. Se escribe una vez y no se negocia por prisa.

---

## 0. La regla

> **Vercel no construye. Nunca.**

Todo lo demás es consecuencia de esa frase.

```text
build   → en la máquina local (o en Actions si es código puro)
deploy  → vercel deploy --prebuilt
```

Si un push a `main` dispara un build en Vercel, es un fallo de configuración, no
un accidente aceptable.

## 1. Estado actual (5 dic 2026)

`Ignored Build Step = exit 0` en:

```text
pandoras-dashboard · nexus-tma · saaspandoras
pandoras-academy · forge-fitness · narai-web
```

Con eso, **ningún push construye**. Respaldo de los valores anteriores:
`/tmp/vercel_ignored_backup.json`.

## 2. Cómo se despliega ahora

```bash
./scripts/deploy.sh pandoras-dashboard          # producción
./scripts/deploy.sh pandoras-dashboard --preview
```

El script hace `vercel build --prod` en local y luego `vercel deploy --prebuilt`.
El build no se factura en Vercel.

**Antes de desplegar:**

1. `bunx tsc --noEmit` limpio en lo que se tocó.
2. Probar en local (`bun dev` o `vercel dev`).
3. Escribir en el chat: qué se despliega, por qué, y qué se revierte si falla.
4. Confirmación explícita. Sin confirmación no hay deploy.

## 3. La máquina de build (por si se reactivan builds)

Si en algún momento se vuelve a construir en Vercel, **primero** bajar la máquina:

```text
Vercel → proyecto → Settings → Build & Deployment → Build Machine → "Standard"
```

Hay que hacerlo proyecto por proyecto; Vercel no tiene ajuste global. Por orden
de impacto:

| Proyecto | Tiempo de build/semana | Prioridad |
|---|---|---|
| pandoras-dashboard | 167 min | **1** |
| forge-fitness | 47 min | 2 |
| saaspandoras / academy / nexus-tma | 9-14 min | 3 |
| narai-web | 7 min | 4 |

Una máquina grande con `--concurrency=1` es el peor de los mundos: usa un núcleo
y se facturan todos.

## 4. Presupuesto

```text
límite duro:  $2.00 de build por semana
alerta:       $0.50 en un día
parada:       si se pasa, se apagan los builds (exit 0) hasta revisar
```

Revisión semanal: `vercel ls <proyecto>` y comparar la columna Duration contra la
semana anterior. Si un proyecto crece sin explicación, se investiga antes de
seguir desplegando.

## 5. Lo que no se hace

- No se deja "Build & Deployment" en automático por comodidad.
- No se conectan más proyectos al mismo repo sin `ignoreCommand`.
- No se despliega para "ver si funciona": se prueba en local.
- No se sube un cambio de configuración con un deploy de producto.
- No se usa `--force` ni builds de preview en cada rama.

## 6. Cómo revertir esta regla

Sólo cuando el gasto esté controlado y con una decisión explícita:

```text
Settings → Git → Ignored Build Step
bash -c 'BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^1}"; turbo query affected --base="$BASE" --packages @saasfly/<paquete> --exit-code'
```

Y antes de reactivar: máquina en Standard + caché remota de Turborepo activa.

## 7. Verificación

```bash
# ¿está apagado el build automático?
vercel project inspect <proyecto>   # revisar en Settings → Git

# ¿cuánto se construyó esta semana?
vercel ls <proyecto>                # columna Duration
```

Si alguien no puede responder "¿cuántos minutos de build llevamos esta semana?",
no hay deploy.

---

# 8. Prueba del 5 dic: por qué Vercel no puede construir el dashboard

Se reactivaron los guards por paquete y se empujó a `main`. Resultado:

```text
@saasfly/dashboard#build   ✖
ERROR  run failed: command exited (1)
Build system report: al menos un evento "Out of Memory" (OOM)
Sugerencia de Vercel: "Switch to Elastic Build Machines"
```

Diez de doce tareas venían de caché; el que revienta es el build de Next del
dashboard. En la máquina Standard (4 vCPU, 8 GB) **no cabe**.

Y la sugerencia de Vercel — máquinas elásticas — es exactamente lo que estamos
evitando: fue el motivo de la factura de 79 horas.

Conclusión: **el dashboard no se construye en Vercel. Nunca.** Se construye en
local y se sube precompilado.

## 8.1 Procedimiento que funcionó

```bash
cd <repo>
vercel link  --yes --project pandoras-dashboard --scope deltoros-projects
vercel pull  --yes --environment=production
vercel build --prod          # ~5 min en local, sin coste de Vercel
vercel deploy --prebuilt --prod --yes   # 16 s, sólo subida
```

Resultado medido:

```text
build local:  5m 14s
deploy:       16 s
alias:        https://www.pbox.dev · https://dash.pandoras.finance → 200
coste build:  $0
```

Si `vercel build` se ejecuta desde `apps/dashboard`, falla con
`ENOENT ... apps/dashboard/apps/dashboard/package.json`. Hay que correrlo **desde
la raíz del repo**, porque el Root Directory del proyecto ya es `apps/dashboard`.

## 8.2 Lo que se queda apagado

```text
pandoras-dashboard · nexus-tma · saaspandoras · pandoras-academy   → exit 0
narai-web · forge-fitness                                          → exit 0
```

Los 45 proyectos del equipo están en `buildMachineType: standard` (verificado
por API). Antes de esto, Vercel elegía máquina elástica sola con el motivo
`long-build-duration`: builds largos → máquina más grande → más CPU facturada.
Ese círculo está roto.
