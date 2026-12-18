# Operación interna: cierre y onboarding de clientes Pandora's

> **INTERNO — NO COMPARTIR CON CLIENTES NI PUBLICAR.**
> Este documento conserva el "cómo" operativo de Pandora's para heredarlo a equipos internos y tenants autorizados. Hacia afuera sólo se comunica **qué hacemos y qué recibe el cliente**, nunca la implementación, reglas internas, scoring, proveedores ni configuración.

## 1. Objetivo

Convertir una conversación comercial en un cliente operando dentro de Pandora's sin depender de seguimiento manual:

1. El operador comparte el pitch o la propuesta por WhatsApp.
2. El cliente acepta en la propuesta visual pública.
3. Se dispara bienvenida, insignia, Growth OS y seguimiento.
4. El cliente firma en el Deal Room.
5. Se genera y envía la opción de pago de la configuración inicial.
6. Si paga por transferencia, queda pendiente de confirmación y un admin aprueba la recepción.
7. El cliente completa el cuestionario de alta y se aprovisiona su tenant (Hermes + Growth OS + Media Co).
8. El portal, Developer Hub de tenant, Hermes y reportes quedan disponibles.

## 2. Principios no negociables

- **Autoridad en servidor:** el email, tenant, monto, cliente y firmante se resuelven en servidor; nunca se confía en IDs del navegador.
- **Separación de tenants:** cada cliente tiene su propio espacio, conocimiento y alcance. Los datos de un cliente no alimentan a otro.
- **Pago como estado explícito:** `pending_confirmation` no es `confirmed`. No se reporta un pago como confirmado hasta aprobación.
- **Cero datos inventados:** si una métrica, firma, pago o correo no existe, se muestra como pendiente/UNKNOWN; nunca como éxito o cero.
- **Idempotencia:** aceptar, firmar, reportar transferencia, aprobar y aprovisionar no deben duplicar clientes, correos, transacciones ni tenants.
- **Interfaz pública mínima:** los datos bancarios se muestran únicamente cuando el cliente elige transferencia; no deben viajar en el HTML inicial.
- **Secretos fuera del repo y de los documentos:** nunca escribir tokens, CLABE reales, contraseñas ni llaves en código, docs o chats.

## 3. Flujo operativo

### 3.1 Entrada por WhatsApp / pitch

- El operador envía el pitch o la propuesta con un enlace público.
- La propuesta visual se puede leer completa sin entrar al Deal Room.
- La propuesta muestra el botón **Aceptar propuesta**.

### 3.2 Aceptación visual

Al pulsar **Aceptar propuesta**:

- se registra la aceptación del firmante autorizado de la sala;
- el cliente queda en estado activo/`closed_won` con metadata de aceptación e insignia;
- se crea/actualiza el lead en Growth OS de `pandoras` como `CLOSED_WON`;
- se envía correo de bienvenida con insignia, enlace personal de firma del PDR y enlace de alta;
- se programa cuestionario a +24 h y recordatorio único a +48 h;
- la sala pasa a `ACCEPTED` (pendiente de firma);
- se registra auditoría y aviso al operador.

### 3.3 Firma en Deal Room

- El cliente abre el enlace personal del correo, acepta NDA y firma la propuesta (EIP-191, sin gas).
- La firma actualiza la evidencia del cliente sin duplicar correos ni el lead de Growth.
- Se envía copia firmada en PDF.
- Al quedar `SIGNED`, se crea automáticamente el enlace de pago de la **configuración inicial**.

### 3.4 Pago: crypto y transferencia bancaria

- El enlace de pago acepta los métodos habilitados: crypto y transferencia bancaria.
- **Crypto:** verificación on-chain en servidor antes de marcar como pagado.
- **Transferencia bancaria:**
  - los datos bancarios del trato se solicitan sólo al elegir el método de transferencia;
  - el cliente reporta la transferencia;
  - se crea una transacción `pending` y el cliente/lead quedan en `pending_confirmation`;
  - el flujo de bienvenida/onboarding sigue activo;
  - el operador/admin ve la transferencia pendiente en `/admin/payments` con cliente, correo, monto, concepto y referencia;
  - el admin **aprueba** cuando confirma la recepción del dinero (o rechaza);
  - al aprobar: transacción `completed`, cliente y Growth en `confirmed`, correo de pago confirmado y continuación del onboarding;
  - al rechazar: estado `rejected` para reintento.

### 3.5 Cuestionario, aprovisionamiento y portal

- El cliente completa el cuestionario en línea (sin wallet) o responde el correo.
- Al enviar el cuestionario con aceptación de privacidad/DPA:
  - se aprovisiona su tenant con Hermes + Growth OS + Media Co;
  - se cargan claims y conocimiento aprobado de Hermes;
  - se envía magic link al portal del cliente;
  - se actualiza Growth OS con tenant, proyecto y siguiente paso.
- El portal del cliente y su Developer Hub viven en `/portal/<slug>/developers`; el Developer Hub de Nexus es interno y no se comparte.

## 4. Estados clave

| Objeto | Estados |
|---|---|
| Cliente | `lead` → `negotiating` → `closed_won` (o `closed_lost`/`churned`) |
| Deal Room | `DRAFT` → `ACCEPTED` → `SIGNED` |
| Pago | `pending` → `pending_confirmation` → `confirmed` / `rejected` |
| Onboarding | `welcome` enviado → `questionnaire` programado/enviado → `reminder` único → tenant aprovisionado |

## 5. Operación de QA

- Todo QA debe usar deal/cliente/tenant con nombre y correo `qa` claramente etiquetados.
- Nunca usar datos de un cliente real para pruebas.
- Los datos bancarios de QA deben ser falsos y marcados como prueba.
- Al terminar: eliminar deal/transacciones/leads/correos/tenants/usuarios QA y limpiar archivos temporales con tokens.
- Los correos ya entregados al buzón de prueba y los registros del proveedor de email no desaparecen de la base del proveedor.

## 6. Verificación mínima antes de decir "listo"

- Aceptación visual: respuesta 200 y correo de bienvenida entregado con enlace PDR.
- Firma: sala `SIGNED` y PDF enviado.
- Pago: enlace creado por el monto vigente, métodos correctos y sin datos bancarios en HTML inicial.
- Transferencia: transacción `pending`, estado `pending_confirmation`, idempotencia al reintentar.
- Aprobación admin: transacción `completed`, cliente/Growth `confirmed`, correo de confirmación entregado.
- Onboarding: tenant aprovisionado con productos y Hermes activo, magic link de portal entregado.
- Regresión: `tsc`, tests y build; nunca declarar un deploy o envío sin evidencia del resultado real.

## 7. Qué se puede decir hacia afuera

Se puede comunicar:

- "Acompañamos la venta con propuesta visual, aceptación y firma digital, onboarding guiado, CRM con atribución, agentes de IA con autorización humana y portal de cliente."
- "El cliente puede pagar por transferencia bancaria o cripto; la transferencia queda en confirmación hasta validación."
- "Cada cliente tiene su propio espacio, conocimiento y permisos."
- "No garantizamos ventas ni resultados; medimos con fuente y evidencia."

No se comparte:

- cómo se implementa internamente el flujo, reglas de scoring, estructura de prompts, arquitectura interna de aprobaciones, nombres de variables/secretos, proveedores internos, configuración de infraestructura, credenciales, CLABES/cuentas reales ni playbooks de operación;
- datos de otros tenants, métricas privadas, márgenes o estrategia de crecimiento.

## 8. Herencia a un tenant

Al habilitar un tenant:

1. Verificar identidad, contexto, capability y alcance de organización.
2. Aprovisionar productos contratados y conocimiento aprobado.
3. Entregar acceso al portal y Developer Hub del tenant.
4. Capacitar al equipo en el uso del portal, aprobaciones y seguimiento.
5. Definir responsables de aprobación y canal de escalamiento.
6. Revisar semanalmente métricas con fuente, decisiones y próximos pasos.
