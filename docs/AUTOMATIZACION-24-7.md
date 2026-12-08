# Automatización 24/7: qué puede correr solo y qué no

Preparado el 8 dic 2026. Con una comprobación en vivo, no con suposiciones.

---

## 1. La comprobación

```
tailscale status
100.95.252.5  bullss-mac-mini   offline, last seen 8d ago
100.68.215.65 delbull-2 (este)  active
```

**El Mac Mini lleva 8 días apagado.** No es una opinión: no responde a
`tailscale ping` ni por SSH. Por lo tanto no puede ser el reloj de nada que deba
publicar o avisar a una hora.

## 2. Las cuatro capas, con lo que cada una puede

| Capa | Puede | No puede | Estado |
|---|---|---|---|
| **Vercel crons** | publicar, medir, avisar; exacto al minuto | trabajos de más de 5 min | **en uso** |
| **Railway** | servicios siempre encendidos (bot de Discord, webhooks) | crons precisos con horario | **en uso** |
| **Mac Mini** | render de video, scraping, lotes de LLM | estar disponible sin estar encendido | **apagado** |
| **Bots de Orca** | investigación, contenido, respuestas asistidas, con memoria | correr solos 24/7: son agentes de chat, no servidores | en uso puntual |

Los bots de Orca (`S'Narai Manager`, `S'Narai Reader`) no son daemons: se activan
cuando el dueño habla con ellos. Pedirles "miles de usuarios diarios" es pedirle
a un asistente que se convierta en una fábrica.

## 3. Qué significa "llegar a miles de usuarios"

No es un problema de automatización, es de **distribución y capacidad de
respuesta**:

```
alcance     lo da la plataforma (IG, X, Discord, Reddit, HN), no el bot
volumen     lo da la cadencia de contenido, que ya está automatizada
cierre      lo da la velocidad de respuesta humana
```

Automatizar más contenido sin aumentar la capacidad de respuesta **empeora** la
conversión: llegan más leads y se atienden peor.

## 4. El cuello medido

```text
1 venta/mes   ≈ 20 conversaciones ≈ 60 leads
60 leads/mes  ≈ 2 por día
```

Dos leads al día los atiende **una persona** con un mensaje base. No hace falta
un ejército de bots: hace falta que el segundo lead del día reciba respuesta en
menos de una hora.

## 5. Qué automatizar ahora (ordenado por impacto)

| Automatización | Impacto | Dónde corre |
|---|---|---|
| Aviso de lead sin respuesta en 60 min | **alto** | Vercel cron (Telegram) |
| Aviso de pieza fallida | medio | publicador → Telegram |
| Resumen de los lunes | medio | Vercel cron (hecho) |
| Respuestas frecuentes por WhatsApp con contenido aprobado | alto | Railway |
| Lote de contenido de la semana | medio | Vercel/Railway (ya existe) |
| Scraping de family offices | medio | Mac Mini **cuando esté encendido**, o Railway |

## 6. Arquitectura recomendada

```text
Vercel    → reloj: publicar, medir, avisar
Railway   → siempre encendido: bots y webhooks
Mac Mini  → taller: renders, scraping, lotes (cuando esté on)
Orca bots → mesa de trabajo: pensar, redactar, investigar
```

Si el Mini se va a usar en serio, primero: encenderlo, activar Tailscale al
arranque, y dejarlo con un cron propio que avise a Telegram si se cae. Mientras
lleve días apagado sin que nadie lo note, no es infraestructura: es una máquina.

## 7. Lo que no se hace

- No se pone un cron crítico en una máquina que duerme.
- No se automatiza la conversación de cierre: ahí se pierde la venta.
- No se escala el contenido antes de poder responder lo que ya llega.
- No se usan agentes para publicar sin aprobación (es la regla del ecosistema).

## 8. Decisión que necesito

1. ¿El Mac Mini vuelve a estar encendido de forma permanente? Si sí, se le puede
   dar el trabajo pesado; si no, todo va a Railway.
2. ¿Quién atiende WhatsApp de 9 a 19? Sin esa respuesta, ninguna automatización
   mejora el cierre.
