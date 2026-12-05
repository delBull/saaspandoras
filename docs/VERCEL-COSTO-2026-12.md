# Por qué se fue el crédito de Vercel (revisión 5 dic 2026)

Sin deploy. Esto es lectura de las tres capturas de Usage + configuración del repo.

---

## 1. Dónde se fue el dinero

| Concepto | Uso | Cargo | % del total |
|---|---|---|---|
| **Build CPU Minutes** | **79 horas** | **$16.38** | **85 %** |
| Edge Function Execution Units | 40 | $2.00 | 10 % |
| Fluid Active CPU | 51 min | $0.12 | — |
| Function Duration | 0.28 GB-h | $0.05 | — |
| Fast Origin Transfer | 605 MB | $0.04 | — |
| Fluido, storage, ISR, imágenes | — | < $0.60 | — |
| **Infraestructura** | | **$19.13** | |

No es tráfico. No es base de datos. No es ancho de banda. **Es tiempo de build.**

79 horas de CPU en seis días son unas 790 CPU-minutos al día. En una máquina
estándar de 4 vCPU eso es **más de tres horas de build diarias**.

## 2. Qué cambió el 24 de noviembre

```text
247adad3  2026-11-24  fix(build): heap 3584 y turbo sin paralelismo para evitar el SIGKILL

- "buildCommand": "SKIP_DTS=1 turbo run build --filter=@saasfly/dashboard..."
+ "buildCommand": "SKIP_DTS=1 turbo run build --filter=@saasfly/dashboard... --concurrency=1"
```

El commit lo dice: el build **moría por memoria a los 8 minutos** (SIGKILL). Se
bajó el heap a 3584 MB y se serializó la compilación de paquetes.

Consecuencia: antes los builds **abortaban a los 8 minutos** (y costaban poco
porque no terminaban); ahora terminan, pero compilan **26 paquetes en fila** más
el build de Next. Ese es el salto. No son más builds: son builds que por fin
terminan, y tardan mucho más.

## 3. Los tres multiplicadores

1. **Serialización.** `--concurrency=1` convierte 26 tareas en una cola.
2. **Sin caché remota.** `turbo.json` no declara `TURBO_TOKEN` ni `TURBO_TEAM`:
   cada deploy recompila todo desde cero. Nada se reutiliza entre builds.
3. **Sin `ignoreCommand` en el dashboard.** `apps/dashboard/vercel.json` no lo
   tiene; `nextjs` y `nexus-tma` sí. Si el dashboard se reconstruye en cada push
   aunque no cambie, se paga entero.

## 4. Lo que propongo, por impacto

### A · Construir en local y subir el resultado (ahorra ~$16/mes)

```bash
vercel build --prod            # compila en tu máquina
vercel deploy --prebuilt --prod
```

Y en el proyecto, **Ignored Build Step** que siempre salte:

```bash
exit 0    # nunca construir en Vercel
```

Vercel deja de cobrar build; sólo sirve el resultado. Requiere que el deploy
salga de una máquina tuya, no de un push.

### B · Si prefieres seguir con Git, caché remota (ahorra ~60-70 %)

1. `TURBO_TOKEN` y `TURBO_TEAM` como variables del proyecto.
2. `ignoreCommand` en `apps/dashboard/vercel.json`:
   `git diff --quiet HEAD^ HEAD -- :/apps/dashboard :/packages :/bun.lock :/turbo.json || exit 0; exit 1`
3. Desactivar preview deployments de ramas que no se revisan.
4. Con caché, `--concurrency=1` casi no cuesta: la mayoría son hits.

### C · Unidades de edge ($2)

El `middleware.ts` corre en **todas** las rutas, incluidas las que no necesitan
sesión. Añadir un matcher que excluya estáticos y assets baja invocaciones y
unidades:

```ts
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets|.*\\..*).*)'],
}
```

## 5. Lo que NO es el problema

- Transferencia: 2 GB y 605 MB. Céntimos.
- ISR: 33 mil lecturas, un centavo.
- Imágenes: 85 transformaciones, $0.00.
- Blob: 315 MB, un centavo.

## 6. Cómo verificarlo antes de tocar nada

En Vercel → Deployments, ordenar por duración y mirar las tres más largas:

```text
¿Cuánto tarda un build del dashboard?   → si pasa de 20 min, es la serialización
¿Cuántos builds hay por día?            → si son más de 6, hay proyectos de más
¿Cuántos proyectos responden al repo?   → cada uno es un build completo
```

Con esos tres números se decide entre la opción A y la B sin adivinar.

## 7. Regla mientras tanto

**No desplegar.** El crédito incluido está en $19.13 de $20. El siguiente build
que corra puede pasarse a facturación real.
