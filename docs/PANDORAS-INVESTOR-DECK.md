# Pandora's · Deck de la sala de inversión

**Estado:** contenido listo para inyectar en la sala `PDR-PANDORAS-CAPITAL`.
**Cifras:** al 30 nov 2026, leídas de la base de producción (no proyectadas).

## Reglas del deck

- Ninguna cifra se escribe a mano: se copia de una consulta y se marca la fecha.
- Sin promesas de rendimiento ni retornos. La ronda (monto y valoración) **no** va
  aquí: se conversa.
- Cada sección responde una pregunta que el inversionista hará de todos modos.

---

## 01 · Problema

Operar un negocio con IA hoy suele ser un prompt sin autoridad. El modelo propone
y, en la práctica, ejecuta: sin permisos explícitos, sin límites, sin auditoría y
sin forma de saber qué hizo ni por qué.

Para una empresa eso no es un asistente: es un riesgo con API.

## 02 · Producto

Una plataforma multi-tenant donde el agente **propone** y el sistema decide:

```
Identidad → Contexto → Capability → Policy → Resource Scope → Ejecución
```

- **Identidad canónica** por persona y organización; el tenant enviado por el
  cliente nunca es autoridad.
- **Capability + policy + scope** resueltos en el servidor, en ese orden.
- **Agentes A2A** con credenciales propias (hash + cifrado), capacidades acotadas
  por rol, cuota por hora/día, caducidad y revocación inmediata.
- **Aprobaciones** con ámbito (`interna`, `tenant`, `deal`): lo que compromete
  dinero o cambia reglas pasa por una persona.
- **Cómputo con costo medido**: cada intento deja costo real, margen y total
  cobrado; los motores escalan a cero cuando no se usan.

## 03 · Demo

Esta sala la genera el producto: el acceso lo aprueba una persona, el contenido
vive detrás del NDA y cada apertura queda registrada.

## 04 · Tracción (base real, 30 nov 2026)

| Métrica | Valor |
|---|---|
| Tenants en la plataforma | **7** |
| Colaboradores activos | **8** |
| Agentes A2A aprobados | **2** |
| Aprobaciones registradas | **6** (3 aprobadas) |
| Piezas en bibliotecas de tenant | **36** |
| Solicitudes de media procesadas | **204** |
| Reuniones creadas | **4** |

Lectura: la plataforma ya opera con varias organizaciones y con agentes reales;
el volumen es pequeño a propósito — cada pieza y cada aprobación tiene costo y
dueño identificables.

## 05 · Modelo de negocio

```
costo real de cómputo  +  margen de plataforma  +  fee por pieza
```

- Cada tenant **recarga su propio saldo**; no se subsidia el consumo de nadie.
- El gasto se mide por tenant y se puede auditar pieza por pieza.
- Sin uso, no hay costo: los endpoints de GPU escalan a cero.
- Ingresos recurrentes por operación, no por licencia anual ciega.

## 06 · Mercado

Quién compra esto: empresas con operación real y varias marcas o unidades
(inmobiliario, educación, retail, servicios), donde una persona no puede estar en
todas las decisiones y la IA sí puede preparar, pero no decidir.

## 07 · Competencia

| Enfoque | Límite |
|---|---|
| Chatbots y "agentes" de propósito general | proponen y ejecutan sin autoridad ni auditoría |
| Automatización clásica | rígida: no negocia ni propone, sólo ejecuta reglas |
| Plataformas de agentes sin gobernanza | rápidas de probar, imposibles de auditar en producción |
| **Pandora's** | agente que propone, gobernanza que autoriza, operación que ejecuta y deja rastro |

## 08 · Equipo

Equipo pequeño, con el producto en producción y el ciclo completo operando:
identidad, agentes, contenido, distribución y medición en el mismo sistema.

## 09 · Ronda

**Fuera del deck por decisión.** Monto, valoración y uso de capital se conversan
en la sesión, con la data room abierta.

## 10 · Riesgos

- Dependencia de proveedores de cómputo y de correo.
- Costo variable de GPU si el uso crece sin control (mitigado con cuotas y topes).
- Competencia de plataformas de agentes con más capital.
- Riesgo de ejecución comercial: el producto está, la distribución es el trabajo.
- Concentración: hoy pocos tenants; el crecimiento depende de venta directa.

## 11 · Anexos

- Arquitectura y contratos congelados (documentación interna).
- Métricas crudas por tenant (misma fuente que la página de consumo del admin).
- Términos, NDA y política de datos del proceso de inversión.

---

## Qué falta para que esto se vea en la sala

1. **Inyectar las secciones** en `PDR-PANDORAS-CAPITAL`: el contenido de este
   documento está listo, pero las secciones no viven en `nexus_deal_rooms`
   (esa tabla no tiene `sections`); hay que ubicar la tabla/estructura que usa el
   aprovisionador y escribir ahí.
2. **Capturas del producto** (Nexus, bandeja de aprobaciones, agentes A2A, media
   con costo): es lo que más pesa visualmente y hoy no existe.
3. **PDF**: verificar si la sala exporta; si no, generarlo desde estas secciones
   con la fecha de corte visible.
4. **Cifras congeladas**: al generar el PDF, anotar "cifras al <fecha>" para no
   confundir data viva con la del documento enviado.
