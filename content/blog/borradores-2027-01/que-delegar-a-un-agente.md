# Qué delegar a un agente y qué debe autorizar una persona

**Tipo:** educativo · **Keyword:** `SISTEMA` · **Landing:** `https://pandoras.finance/es/hermes`
**Estado:** borrador interno (`SPECIFICATION ONLY`), sin publicar.

## Tesis

Un agente gobernado puede preparar, responder y ordenar. Lo sensible —pagos, envíos, cambios de estado o compromisos— requiere autorización humana y registro.

## Cuerpo propuesto

Antes de automatizar una tarea conviene separar tres niveles:

- **Puede solo:** responder con conocimiento aprobado, resumir, clasificar y preparar un siguiente paso.
- **Requiere autorización:** ejecutar pagos, enviar mensajes sensibles, cerrar una cita o modificar un estado.
- **Nunca debe solo:** conceder permisos, inventar información o saltarse una regla del servidor.

La diferencia no vive en el prompt ni en la interfaz. Vive en reglas deterministas del servidor y en un registro de quién aprobó qué y cuándo.

Cuando el agente propone y la persona autoriza, la operación se vuelve más rápida sin perder control. El objetivo no es quitar personas del proceso: es que revisen lo importante con contexto y evidencia.

**CTA:** conoce Hermes en `https://pandoras.finance/es/hermes`.
