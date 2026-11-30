# Pandora's · Deal Pod de inversión (captación de capital propio)

**Estado:** PROPUESTA — pendiente de aprobación.
**Área:** MARKETING / CAPITAL (cola de estrategias pendientes).
**Origen:** mismo patrón que los pods PATRIA y VILLAGE, aplicado a la casa.

---

## 1. Tesis

Los pods PATRIA y VILLAGE convencen mostrando el producto: el deal room, el
NDA, el deck, la data room, la trazabilidad de quién abrió qué y cuándo. La
tesis para levantar capital de Pandora's es literal:

> **Que el inversionista invierta en lo que ya lo convenció: el sistema que está
> usando para evaluarnos.**

No se le pide fe en un pitch: se le da acceso al mismo producto que genera,
aprueba, distribuye y mide. Cada paso que da dentro del pod es, a la vez,
demostración y dato.

## 2. Perfil del inversionista objetivo

| Rasgo | Criterio |
|---|---|
| Tipo | Angel / pre-seed / seed. Family office con tesis tech. |
| Geografía | LATAM (MX, CO, CL) y US hispano. Después Europa. |
| Tesis | Agentes de IA aplicados a operación real, proptech, fintech, growth. |
| Ticket | 25k–250k USD (definir en la data room, no en el primer contacto). |
| Señal clave | Ya invirtió en los últimos 12 meses en algo del stack (IA aplicada, real estate tokenizado, growth automation). |
| Descartar | Fondos que exigen control, o que piden retornos garantizados. |

## 3. Activos del pod (lo que se reutiliza, no se reinventa)

| Activo | Dónde vive |
|---|---|
| Pantalla de pitch por pod | `apps/dashboard/src/app/pitch/<slug>/page.tsx` |
| Deal room con NDA y acceso por solicitud | `nexus/rooms`, `docs/DEAL-POD-ACCESS-REQUESTS.md` |
| Aprovisionamiento del pod | `apps/dashboard/scripts/provision-deal-pod.ts` |
| Atribución de origen | códigos `/l/<code>` + `social_attribution` |
| Material institucional | documentos legales del tenant (no se inventan cifras) |
| Medición de interés | aperturas, tiempo en sala, descargas, preguntas |

Lo que **no** se hace: inventar rendimientos, prometer retornos, publicar precios
o fases en el primer contacto.

## 4. Plan de prospección (scraping dirigido, no spam)

### 4.1 Fuentes y señales

| Fuente | Qué se extrae | Señal de interés |
|---|---|---|
| Directorios de fondos y angels (perfiles públicos) | tesis, ticket, geografía, portfolio | inversión reciente en IA aplicada / proptech |
| Anuncios públicos de rondas | empresa, monto, participantes | quién entró en rondas seed LATAM |
| Newsletters y podcasts de VC | autor, tesis declarada | ha escrito sobre agentes/automatización |
| Comunidades (Discord/Slack/X) | temas y actividad | pregunta por operaciones, no sólo por IA |
| Aceleradoras y programas | cohortes y mentores | cercanía con el problema que resolvemos |

### 4.2 Reglas de ética y cumplimiento

- Sólo **datos públicos y profesionales**; nada de datos personales sensibles.
- Contacto **uno a uno**, con contexto y opt-out explícito. Sin secuencias masivas.
- Límite duro: máximo 20 contactos nuevos por semana por persona del equipo.
- Registro de origen del dato y de la fecha de consentimiento cuando exista.
- Si alguien pide no ser contactado, se marca y no se vuelve a tocar (lista de
  exclusión persistente, no "por campaña").

### 4.3 Puntuación (scoring) del prospecto

```
+3  invirtió en IA aplicada/proptech en los últimos 12 meses
+2  ticket compatible declarado públicamente
+2  geografía operativa (LATAM / US hispano)
+2  tesis pública sobre agentes o automatización
+1  conexión de segundo grado con alguien del equipo
-3  pide control o retornos garantizados
-5  fondo con foco exclusivo en otra industria
```

Se prioriza 7+; se descarta por debajo de 3. El scoring se recalcula con cada
señal nueva, no se congela en la primera pasada.

## 5. Secuencia del pod (de contacto a compromiso)

```
1. Señal detectada          → ficha del prospecto (fuente, tesis, ticket)
2. Primer contacto          → mensaje corto, una idea, sin deck adjunto
3. Respuesta                → enlace `/l/<code>` a la pantalla del pod
4. Solicitud de acceso      → cola de aprobación (un humano decide)
5. NDA + deal room          → material institucional, preguntas en sala
6. Sesión                   → agenda soberana, resumen y tareas automáticas
7. Seguimiento              → correo con resumen y siguientes pasos
8. Data room                → números reales, sin proyecciones inventadas
9. Decisión                 → compromiso, o "no ahora" con motivo registrado
```

Cada paso deja rastro medible: quién abrió, cuánto tiempo, qué preguntó, cuándo
volvió. El propio producto genera la evidencia de interés.

## 6. Métricas del pod

| Métrica | Objetivo inicial |
|---|---|
| Contactos nuevos por semana | 20 (máx.) |
| Tasa de respuesta | ≥ 15 % |
| Solicitudes de acceso | ≥ 40 % de las respuestas |
| Sesiones agendadas | ≥ 25 % de los accesos |
| Data room abierta | ≥ 60 % de las sesiones |
| Compromisos | 1–2 por trimestre (realista, no promesa) |

Se revisan semanalmente. Si la tasa de respuesta cae por debajo de 8 % dos
semanas seguidas, se cambia el mensaje, no se aumenta el volumen.

## 7. Material que hay que producir (antes de contactar)

1. **Ficha del pod** con la tesis y qué se demuestra (sin cifras).
2. **Deck institucional** con números reales del producto y tracción verificable.
3. **Data room** con métricas de uso, roadmap y riesgos declarados.
4. **Preguntas frecuentes del inversionista**, respondidas por escrito.
5. **Política de datos** del proceso de prospección (qué se guarda y por cuánto).

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| Parecer un pitch genérico | el pod usa el producto real; el prospecto lo opera |
| Spam y daño de marca | límite semanal, mensajes uno a uno, opt-out persistente |
| Promesas que no se sostienen | cifras sólo desde la base real; lo no disponible se declara |
| Dependencia de un solo inversionista | pipeline con al menos 30 fichas activas |
| Fuga de material | NDA, acceso por aprobación, tokens revocables |

## 9. Cola de trabajo (se registra como tareas MARKETING)

1. Aprobar tesis y perfil del inversionista objetivo.
2. Construir la primera lista de 50 fichas con scoring.
3. Producir ficha, deck y data room.
4. Definir política de datos y lista de exclusión.
5. Lanzar la primera semana de contacto (20 máximo) y medir.
