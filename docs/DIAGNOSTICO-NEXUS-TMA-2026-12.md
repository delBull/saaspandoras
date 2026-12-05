# Diagnóstico: Nexus TMA vacío y ruido de WordPress en Vercel

Fecha: 5 dic 2026. Revisión de código y de producción en vivo, sin deploy.

---

## 1. Síntoma

- Entrar a `tma.pandoras.finance`, autenticar con Telegram → **correcto**
  (`[NexusTmaAuth] ✅ Authenticated collaborator #140 (SUPER_ADMIN) with 13 capabilities`).
- Dentro: **sin tareas, sin pipeline, sin nada**. En `dash.pandoras.finance` el
  Nexus web está lleno.

## 2. Prueba que decide en 30 segundos

Con la TMA abierta y autenticada, abrir DevTools → Network y recargar. Mirar las
tres primeras llamadas a `dash.pandoras.finance/api/v1/tma/nexus/*`:

| Resultado | Causa | Siguiente paso |
|---|---|---|
| **401 Unauthorized** | la cookie de sesión no resuelve | causa A |
| **200 con `[]` o `tasks: []`** | el filtro de la consulta no devuelve nada | causa B |

Sin esa prueba, las dos causas siguen siendo compatibles con los logs.

## 3. Causa A · la sesión del TMA no resuelve en producción

`apps/dashboard/src/app/api/integrations/telegram/team/auth/route.ts` fijaba en
la cookie el **token ya hasheado** que vive en `nexusCollaborators.token`.
`getNexusAuthContext` vuelve a hashear lo que llega, así que el hash del hash no
coincide con ningún registro:

```text
login      → 200 y cookie con el hash
cada GET   → hash(hash) → sin registro → 401
UI         → estado vacío, sin pistas
```

Esto está documentado en el propio archivo:

> «Antes se ponía en la cookie el hash almacenado, y `getNexusAuthContext` lo
> volvía a hashear: el login pasaba pero todas las llamadas del TMA daban 401.»

El arreglo existe (emite sesión nueva con `issueCollaboratorSessionToken`), pero
entró en el commit `83f8fa5c` del **2 dic**. Si el deploy vigente es anterior a
esa fecha —y hoy no hay deploy nuevo—, producción sigue con el comportamiento
viejo.

Evidencia:

```text
git log -S "todas las llamadas del TMA daban 401"
83f8fa5c  2026-12-02  release: lote de producción (deal pods, A2A, media, IG, voz)

git show 83f8fa5c -- .../team/auth/route.ts
- cookieStore.set("pandoras_nexus_token", collaborator.token, …)
+ cookieStore.set("pandoras_nexus_token", issued.sessionToken, …)
```

`origin/main` ya contiene el arreglo; falta que el deploy lo publique.

## 4. Causa B · el TMA pregunta distinto que la web

Aunque la sesión resuelva, las dos pantallas no piden lo mismo:

| Dato | Nexus web | TMA |
|---|---|---|
| Tareas | `getTasks(org)` → **todas** las de la organización | asignadas a mí **o** sin asignar + `TEAM_VISIBLE` + `OPEN` |
| Pipeline | por proyecto del contexto | `projects.slug = 'pandoras'` y si no existe → `{leads: [], dueToday: 0}` |

Código:

```text
apps/dashboard/src/app/api/v1/tma/nexus/tasks/route.ts:29-45
  or(eq(assigneeCollaboratorId, me),
     and(isNull(assignee), visibility='TEAM_VISIBLE', status='OPEN'))

apps/dashboard/src/app/api/v1/tma/nexus/pipeline/route.ts:26-34
  orgSlug = canonicalOrgId.replace(/^org_/,'')
  select projects where slug = orgSlug
  if (!project) → vacío
```

Con `SUPER_ADMIN`, `getNexusAuthContext` fija `canonicalOrgId = 'pandoras'`
(`packages/shared/src/nexus/nexus-rbac.ts:790`). Si las tareas del equipo están
asignadas a otras personas y las del pipeline viven en un proyecto con otro slug,
la TMA muestra cero aunque la web muestre todo. No es un fallo de sesión: es que
**el TMA está diseñado para «mi trabajo», no para «todo el trabajo»**, y un
SUPER_ADMIN espera lo segundo.

Propuesta mínima (no aplicada): que el rol `SUPER_ADMIN` en superficie TMA vea
las tareas de la organización sin el filtro de visibilidad, y que el pipeline,
si no hay proyecto con ese slug, liste los proyectos activos en vez de devolver
vacío. Es cambio de consulta, no de contrato.

## 5. El «WordPress» de los logs

No hay WordPress. Lo que hay es un catch-all:

```text
apps/dashboard/src/app/[slug]/page.tsx
🔗 Processing shortlink: wp
❌ Shortlink not found: wp
📭 Shortlink page not found: wp
```

Cualquier ruta desconocida se interpreta como shortlink: consulta la base y
escribe tres líneas. Los bots que buscan WordPress (`/wp`, `/wordpress`,
`/blog`, `/new`, `/old`, `/favicon.png`) generan ese ruido.

**Corregido en el repo, sin deploy:** se descarta antes de tocar la base y sin
escribir logs cuando la ruta trae extensión o es un objetivo de escaneo. Un
shortlink real se normaliza a `[a-z0-9-]`, así que nunca lleva punto; el guard no
puede ocultar un enlace legítimo.

```text
apps/dashboard/src/app/[slug]/page.tsx
  IGNORED_SLUGS  wp, wp-admin, wp-login, wordpress, xmlrpc, blog, new, old, admin, …
  looksLikeBot() extensión (.) o slug de escaneo → not_found sin log
```

## 6. Lo que no es

- **CORS**: `tma.pandoras.finance` es del mismo sitio que `dash.pandoras.finance`
  y el middleware acepta `*.pandoras.finance`. Preflight verificado: 204 con
  `access-control-allow-origin` correcto para ese origen.
- **Dominio**: la TMA responde 200 en `tma.pandoras.finance` (build de Vite).
- **Credenciales**: el login devuelve colaborador y 13 capacidades.

## 7. Aparte: dos cosas que conviene mirar después

1. `[CapabilityRegistry] Registered …` y `[HermesComposition] Dependencies
   successfully injected` aparecen en **cada request** (`/api/cron/prospects`,
   `/api/access-state`). Eso es composición por invocación: cuesta latencia en
   cada arranque en frío. No causa el problema del TMA, pero es gasto.
2. Los logs de `/api/cron/prospects` no muestran resultado del cron, solo el
   arranque. Si el cron no está procesando prospectos, hay que instrumentarlo.

## 8. Resumen

| Hallazgo | Estado | Evidencia |
|---|---|---|
| Fix de cookie de sesión TMA no desplegado | **muy probable** | commit del 2 dic + sin deploy nuevo |
| TMA filtra tareas por «mías», la web muestra todas | **confirmado en código** | `tasks/route.ts:29-45` |
| Pipeline vacío si no existe `projects.slug='pandoras'` | **confirmado en código** | `pipeline/route.ts:26-34` |
| Ruido de «WordPress» = bots contra el catch-all | **confirmado** | `[slug]/page.tsx` |
| CORS / dominio / credenciales | descartados | preflight 204 + login 200 |
