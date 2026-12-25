# Pandora's · Emails de Navidad 2026 y Año Nuevo 2027

**Estado:** ejecutado (Navidad enviado; Año Nuevo programado en Resend).
**Remitente:** `Pandora's <hello@pandoras.finance>` · Reply-To `hello@pandoras.finance`.
**Proveedor:** Resend (dominio `pandoras.finance` verificado).

## 1. Audiencia

- **33 destinatarios únicos** enviados/programados (equipo y colaboradores activos, clientes, leads con consentimiento, prospectos, firmantes/NDA y contactos de ecosistema).
- Deduplicación por email en minúsculas; personalización con nombre cuando existe (`Hola {{nombre}}:` / `Hola:`).
- Excluidos bajo la regla aprobada:
  - 24 leads de `demo-celeste` con correos sintéticos `@example.invalid` (no entregables; no se puede enviar a un dominio inválido). Los contactos reales de Celeste que sí tienen email (`celesteresidences.com`, `Celeste Beach Residences & Spa`) quedaron incluidos.
  - 2 leads reales con `consent=false` (`gmail.com`, `rabbitty.me`) excluidos por la regla de consentimiento.
  - 29 registros de prueba/sintéticos internos (`E2E Test`, `General Public`, `academy_candidates` seed `@pandoras.finance`, `carlos@partner.com`).
  - Correos inválidos/duplicados y dominios reservados (`example.com`, `.invalid`, etc.).
- Footer con explicación del envío y baja manual; encabezado `List-Unsubscribe: <mailto:hello@pandoras.finance?subject=unsubscribe>`.

## 2. Navidad 2026 — enviado

- **Asunto:** `Gracias por construir este año con nosotros`
- **Preheader:** `Un mensaje del equipo de Pandora's para cerrar el año con calma.`
- **Eyebrow / H1:** `NAVIDAD 2026` / `Cerrar el año también es un acto de diseño.`
- **CTA:** `Ver Pandora's` → `https://pandoras.finance/es?utm_source=email&utm_medium=newsletter&utm_campaign=navidad-2026`
- **Cuerpo:** cierre de año agradeciendo a la comunidad; pausa real, menos ruido, más presencia; regla “proponer con claridad, actuar con permiso y dejar registro”; PD con respuesta humana.
- **Prueba interna:** enviada a `hello@pandoras.finance` → `delivered`.
- **Envío:** 33/33 aceptados con HTTP 2xx (IDs de Resend guardados en el reporte operativo, no en el repo).
- **Estado Resend posterior (consulta por ID):** 27 `delivered`, 3 `clicked`, 2 `sent` (en tránsito), 1 `suppressed` (supresión previa del proveedor).

## 3. Año Nuevo 2027 — programado

- **Fecha/hora:** `2027-01-01T15:00:00.000Z` = **1 de enero de 2027, 09:00 CDMX (UTC-6)**.
- **Asunto:** `2027: no necesitas correr más, necesitas mejor sistema`
- **Preheader:** `Un deseo concreto del equipo de Pandora's para este nuevo ciclo.`
- **Eyebrow / H1:** `AÑO NUEVO 2027` / `Un nuevo ciclo empieza con una decisión simple.`
- **CTA:** `Conocer Hermes + Growth` → `https://pandoras.finance/es/hermes?utm_source=email&utm_medium=newsletter&utm_campaign=anio-nuevo-2027`
- **Cuerpo:** aplica el aprendizaje del A/B test (dependencia del teléfono + claridad): un negocio que no depende del teléfono, datos en un solo lugar, decisiones explicables y seguimiento que no se pierde; “menos heroísmos, más estructura”.
- **Programación:** 33/33 aceptados por Resend con `scheduled_at`; verificación `GET /emails/{id}` → `last_event: scheduled`.

## 4. Diseño del template

- HTML responsive de 580 px, fondo `#0A0A0A` sobre `#050505`, acento dorado `#C5A059`, tipografía serif en H1/marca y sans en cuerpo, botón dorado con texto oscuro.
- Incluye versión texto plano, preheader oculto, personalización escapada y footer de baja.
- Sin métricas inventadas ni promesas financieras.

## 5. Pendiente / seguimiento

- Revisar en Resend el estado final de los 2 en tránsito y el motivo del destinatario `suppressed`.
- El correo de Año Nuevo queda programado; si se requiere editar/cancelar, se hace desde Resend antes del 1 ene 2027 09:00 CDMX.
