# Mac Mini: qué le podemos dar y qué ahorra de verdad

Revisión del 8 dic 2026, con la máquina encendida. Todo lo de abajo está medido,
no supuesto.

---

## 1. Inventario real (medido ahora)

```text
host        bullss-Mac-mini.local       (MagicDNS: bullss-mac-mini.taild7a2e2.ts.net)
CPU/RAM     12 núcleos · 16 GB
disco       64 GB libres de 233 GB
macOS       15.8.3
sueño       sleep 0 · disksleep 0 · standby 0 · womp 1   ← configurada para no dormir
uptime      43 min (la acabas de encender)
```

Herramientas:

| Hay | No hay |
|---|---|
| Ollama corriendo (`ollama serve`) | Homebrew |
| qwen2.5:7b · dolphin-llama3:8b · minicpm5-2b | node / npm / bun |
| nomic-embed-text (embeddings) | ffmpeg |
| Python 3.14.5 + pip | Chrome / Chromium CLI |
| git · rsync · sqlite3 | psql · docker CLI |
| Brave Browser · VS Code · Orca · Docker.app | |

Los 10 GB de modelos ya están descargados: **no hay que gastar ancho de banda en
eso**.

## 2. Qué puede hacerla valiosa sin modelos grandes

La regla que pediste —nada de LLM grandes— se cumple. Lo que sí aguanta:

### 2.1 Extracción y clasificación con modelos de 7B

`qwen2.5:7b` corre en 16 GB. El módulo de prospección
(`lib/prospecting/extract.ts`) ya usa un LLM sólo para una tarea: sacar
`{company, personName, role, email, door}` de un texto plano y devolver JSON. Es
exactamente el tipo de trabajo donde un 7B rinde y donde no hace falta GPT-4.

### 2.2 Embeddings locales

`nomic-embed-text` (274 MB) para `hermes_knowledge` y para buscar dentro de los
documentos de S'Narai. Los embeddings se pagan por token y se generan en lote:
es el trabajo perfecto para una máquina de casa.

### 2.3 Recolección de prospectos sin el límite de 45 s

Hoy el runner corre en una función serverless con presupuesto de **45 s** y 60 s
de `maxDuration`. En el Mini puede correr 30 jobs sin reloj encima, con
`robots.txt` y rate limit ya implementados en `lib/prospecting/http.ts`.

### 2.4 Renders de video

Los reels de S'Narai se renderizan en la laptop. El Mini puede hacerlo de noche,
sin interrumpirte, con `ffmpeg` + Remotion headless.

### 2.5 Respaldo nocturno de Neon

`pg_dump` comprimido a disco local cada noche. No sustituye a Neon: da una copia
fuera de la nube, en tu casa, por si el endpoint se cae o alguien borra algo.

## 3. Lo que NO debe hacer

| No | Por qué |
|---|---|
| Recibir webhooks (WhatsApp, Discord, pagos) | necesita estar encendida al segundo; Railway sí lo garantiza |
| Publicar a hora exacta | un corte de luz o un reinicio y la pieza no sale; Vercel cron sí |
| Ser la base de datos primaria | IP doméstica, un disco, sin réplica |
| Servir a Vercel funciones en la nube | Vercel **no** ve la IP de Tailscale: no hay ruta |
| LLM grandes | 16 GB, sin GPU dedicada |

El punto de "servir a Vercel" es el que más se equivoca: para que una función de
Vercel llame al Mini habría que exponerlo con Tailscale Funnel a internet.
**No lo recomiendo.** El trabajo pesado se corre *en* el Mini y escribe a Neon.

## 4. Dónde está el ahorro

| Gasto | Cómo baja | Requiere |
|---|---|---|
| **Vercel · Build CPU** | construir en el Mini y subir `--prebuilt` | node + bun en el Mini |
| **OpenAI · extracción** | qwen2.5:7b local en el runner del Mini | node + bun + runner local |
| **OpenAI · embeddings** | `nomic-embed-text` local | node + bun |
| **Neon · despertares** | rollups calculados una vez y guardados; menos consultas pesadas por request | cambio de código |
| **Railway · servicio `deployer`** | es por demanda y ya es idempotente: puede vivir en el Mini | bun + repo |
| **Laptop** | renders y lotes dejan de ocuparte la máquina | ffmpeg + node |

Lo que **no** recomiendo mover: `Discord Bot` y `api_pandoras_miniapp`. Son
webhooks: si el Mini se apaga, se pierden eventos.

Facturación actual: **NO VERIFICADA**. No leí las consolas de Vercel, Neon ni
Railway. Antes de mover nada conviene mirar:

```text
Vercel → Usage → Build CPU Minutes
Neon   → Usage → CU-hours
Railway → Usage → por servicio
```

## 5. Qué instalar (una sola vez, ~4 GB)

```bash
# Homebrew (no está)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew install node@22 bun ffmpeg
npx --yes @remotion/cli  # trae chrome-headless-shell al primer render
```

No hace falta Chrome: Brave ya está y Remotion puede usar su binario headless.

## 6. Los tres mínimos antes de confiarle trabajo

1. **Aviso de caída.** Un cron en el Mini que cada 10 minutos haga ping a un
   endpoint y, si no hay respuesta en 10 minutos, avise a Telegram. Ya existe
   `bullslab-check` en tu `.zshrc`: falta el lado que avisa solo.
2. **Arranque sin sesión.** `launchd` con `RunAtLoad` para Tailscale y para los
   trabajos. Si depende de que alguien inicie sesión, se cae y nadie lo nota —
   ya pasó con los 8 días apagado.
3. **Trabajos idempotentes.** Si se apaga a media recolección, el job se
   reintenta sin duplicar prospectos. El runner ya deduplica por `dedupe_key`.

## 7. Veredicto

**Viable y conveniente**, con un alcance concreto: extracción, embeddings,
recolección, renders y respaldos. No es un servidor de producción y no debe
intentarlo.

Orden que propongo:

```text
1. Homebrew + node + bun                    (30 min, tú o yo por SSH)
2. respaldo nocturno de Neon                (1 h)   ← primero lo que protege
3. runner de prospección local              (2 h)
4. embeddings locales para hermes_knowledge (2 h)
5. renders de noche                         (1 h)
6. build prebuilt para Vercel               (30 min)
```

Los pasos 1 y 2 no tocan producción. El 3 y el 4 sí escriben en Neon, así que van
con el runner apagado en Vercel hasta comprobar que no duplican.
