# Mensaje para el proyecto Forge: cómo desplegar sin gastar de más

Copia y pega esto en el proyecto de Forge (o guárdalo como su `AGENTS.md`/README
de deploy).

---

## Deploys de Forge: regla nueva

Hasta nuevo aviso, **Vercel no construye este proyecto**. El build se hace en
local y se sube ya compilado. El motivo es de coste: el equipo gastó 79 horas de
Build CPU en una semana y `forge-fitness` aportó 47 minutos de build, con 29
deployments en siete días.

### Cómo desplegar

```bash
# 1. comprobar que compila
bun x tsc --noEmit

# 2. construir y subir el resultado (no se factura build en Vercel)
vercel build --prod
vercel deploy --prebuilt --prod
```

### Lo que ya está hecho

El `Ignored Build Step` del proyecto `forge-fitness` está en `exit 0`: ningún
push construye. **Un push a `main` ya no publica nada.** Eso es intencional.

Si necesitas publicar, usa los dos comandos de arriba desde tu máquina.

### Reglas

1. **Un deploy por día como máximo.** Si necesitas más, es que algo no se probó
   en local.
2. **Nada se despliega sin probarlo en local** (`bun dev`).
3. **No reactivar builds automáticos** sin avisar al equipo de plataforma.
4. **No cambiar la Build Machine** a una más grande: si algún día se reactivan
   builds, debe quedar en Standard (4 vCPU).
5. Si un deploy falla, se arregla en local y se vuelve a subir; no se deja el
   pipeline reintentando.

### Por qué

- Un build de 4 minutos en una máquina de 8 vCPU se factura como 32 minutos de
  CPU.
- `--concurrency=1` con una máquina grande usa un núcleo y cobra todos.
- Con `--prebuilt`, el coste de build es **cero**: sólo se sirven archivos.

### Cómo comprobar cuánto llevas

```bash
vercel ls forge-fitness     # columna Duration
```

Si no puedes responder cuántos minutos de build llevas esta semana, no despliegues.

### Cómo volver al modo anterior (sólo con permiso)

```text
Vercel → forge-fitness → Settings → Git → Ignored Build Step → comando por paquete
```

Y antes: Build Machine en Standard y caché remota activa.
