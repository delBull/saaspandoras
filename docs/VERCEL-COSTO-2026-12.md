# Por qué se fue el crédito de Vercel — medido, no supuesto

Revisión del 5 dic 2026. Datos obtenidos con la API de Vercel (token del CLI),
no de la captura. Sin deploy.

---

## 1. Los números reales

Ventana: últimos 7 días · equipo `deltoros-projects`.

```text
deployments:            202
  producción:           162
  preview:               40
tiempo de build (pared): 261 min = 4.3 h
```

| Proyecto | Builds | Min. medio | Total |
|---|---|---|---|
| pandoras-dashboard | 42 | 4.1 | **167 min** |
| forge-fitness | 29 | 1.6 | 47 min |
| saaspandoras | 41 | 0.7 | 14 min |
| pandoras-academy | 41 | 0.6 | 14 min |
| nexus-tma | 41 | 0.5 | 9 min |
| narai-web | 7 | 1.0 | 7 min |

**Cinco o seis proyectos construyen en cada push.** El dashboard se lleva el 64 %
del tiempo de build con sólo el 21 % de los deployments: es el único caro por
minuto.

## 2. La cuenta que cuadra

La factura dice **79 horas de Build CPU**. El tiempo real de pared son 4.3 h.

```text
79 h ÷ 2.8 h (sólo dashboard) ≈ 28 vCPU
```

Eso sólo se explica si el proyecto `pandoras-dashboard` está construyendo en una
**máquina de ~30 vCPU** ("Turbo"). Y ahí está el desperdicio: el build corre con
`--concurrency=1`, o sea **usa un núcleo y se facturan treinta**.

```text
turbo run build --filter=@saasfly/dashboard... --concurrency=1
```

El `--concurrency=1` se puso el 24 de noviembre para evitar el SIGKILL por
memoria. Es correcto para la memoria y desastroso para el coste si la máquina es
grande.

**Confirmación pendiente:** Vercel → pandoras-dashboard → Settings → Build &
Deployment → *Build Machine*. Si dice Turbo, ahí está el 87 % de la factura.

## 3. Lo que NO es el problema

- CORS, tráfico, ISR, imágenes, Blob: céntimos.
- El `Ignored Build Step` **está bien puesto**: `turbo query affected --exit-code`
  devuelve 1 cuando hay cambios y Vercel construye con 1, ignora con 0. Verificado
  contra la documentación y contra el comando real.
- No hay builds duplicados por reintentos.

## 4. Lo que ya se hizo (efectivo ahora, sin deploy)

Se puso `Ignored Build Step = exit 0` en los seis proyectos que gastan:

```text
pandoras-dashboard · nexus-tma · saaspandoras
pandoras-academy · forge-fitness · narai-web
```

Con eso **ningún push construye nada** mientras estemos en pausa. Es un ajuste de
proyecto, no un deploy, y aplica desde ya.

Revertir es una línea por proyecto. Respaldo de los valores anteriores:

```text
/tmp/vercel_ignored_backup.json
```

Para volver al guard por paquetes, en Settings → Git → Ignored Build Step:

```bash
bash -c 'BASE="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^1}"; turbo query affected --base="$BASE" --packages @saasfly/dashboard --exit-code'
```

## 5. El plan para bajar 60-70 % (u 87 %)

En orden de impacto:

### A · Bajar la máquina del dashboard a Standard (4 vCPU)

- Coste actual estimado: ~28-30 vCPU facturados por minuto.
- Con 4 vCPU: **la misma factura baja ~85 %** sin tocar una línea de código.
- El build tarda más en pared, pero se factura lo que se usa.

### B · Caché remota de Turborepo

- Activa *Remote Caching* en el proyecto.
- En el siguiente deploy, la mayoría de las tareas son hits: minutos a segundos.
- Requiere el deploy que autorice Marco.

### C · Menos proyectos respondiendo a cada push

Con `ignoreCommand` por proyecto ya se evita lo que no cambió, pero cinco
proyectos siguen despertando por cualquier commit en `packages/`.

- `forge-fitness` y `pandoras-academy` no comparten ese monorepo: revisar qué los
  dispara.
- Considerar un solo proyecto Vercel para el dashboard y desplegar los demás sólo
  a mano.

### D · Edge: $2.00

El middleware corre en todas las rutas. Un matcher que excluya estáticos y
archivos con extensión baja invocaciones. Marginal frente a A.

## 6. Regla mientras tanto

**No desplegar.** Crédito incluido en $19.13 de $20 y builds ya detenidos.

Orden para reanudar: (1) bajar la máquina, (2) activar caché remota, (3) deploy
prebuilt o por Git, (4) volver a poner los guards por paquete.

## 7. Alternativa si el gasto no baja: construir fuera

```bash
vercel build --prod
vercel deploy --prebuilt --prod
```

Con `Ignored Build Step = exit 0` permanente, Vercel sólo sirve archivos y el
build lo paga tu máquina. Es la opción más barata y ya está medio montada.
