# Enterprise self-serve (DEV_ACCESS) — propuesta

Fecha: 2026-12-27 · Estado: **propuesta para decisión**.

## Situación

Starter ($99/mes) y Growth ($199/mes) ya tienen solicitud self-serve desde el
Developer Hub (`pendingPlan` → facturación mensual → pago → activación).
Enterprise es precio/contrato custom y hoy requiere venta asistida. No conviene
inventar un precio fijo ni activar Enterprise sin pago/contrato.

## Opciones

### A. Enterprise asistido con intake self-serve (recomendado)
1. En el Developer Hub, el owner ve **“Solicitar Enterprise”**.
2. Completa un formulario corto: empresa, caso de uso, volumen estimado
   (eventos/mes, mensajes A2A, canales), contacto de facturación y wallet.
3. El servidor guarda la solicitud (`pendingPlan: 'enterprise'`,
   `enterpriseRequest: { status: 'requested', ... }`) **sin activar nada** y
   notifica al equipo por Telegram/Discord y email.
4. Operación cotiza y genera un **link de pago/contrato** (Stripe/cripto o
   contrato firmado). Al confirmarse el pago/contrato, se ejecuta la misma
   activación canónica que ya usa `applyPendingProductPlan`/billing, con plan
   Enterprise y capabilities de `hermes_a2a`, `commerce_api`, etc.
5. La UI muestra estado honesto: `requested` → `quoted` → `pending_payment` →
   `active`, con el detalle y el siguiente paso.

**Ventajas:** conserva control comercial y precio custom; no requiere prorrateo
ni un checkout nuevo; reutiliza notificaciones, billing y activación existentes.
**Costo:** bajo (formulario + estado + acción admin de cotización/link).

### B. Checkout Enterprise con precio configurable
Agregar un precio Enterprise configurable por tenant y reutilizar el checkout
existente. Más automatización, pero exige decidir precio, prorrateo, impuestos y
contrato; mayor riesgo comercial y de compliance. Se puede hacer después de A.

### C. Dejarlo como venta asistida
Cero código; el prospecto escribe por correo/WhatsApp. No recomendado: deja un
hueco en el hub y no deja registro de la intención.

## Recomendación

Implementar **A** en una iteración corta:
- `POST` autenticado owner (`settings.write`) para registrar la solicitud
  Enterprise (idempotente: una solicitud abierta por proyecto).
- Notificación a operación y tarjeta en el hub con estado y contacto.
- Acción admin para adjuntar link de pago/contrato y activar Enterprise tras
  confirmación; nunca activar por el solo hecho de solicitarlo.
- Auditoría de la solicitud y de la activación.
