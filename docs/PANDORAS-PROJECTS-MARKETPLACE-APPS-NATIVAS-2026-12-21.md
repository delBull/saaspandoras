# Pandora's Projects · Pandora's Marketplace · Apps nativas

**Fecha:** 2026-12-21.
**Estado:** `SPECIFICATION ONLY` — documento de arquitectura y contexto. **No se implementó nada de esta línea**, no se tocaron migraciones ni datos, no se modificó `/api/bootstrap`, no se hizo merge ni deploy. Sirve como norte para la siguiente etapa.

## 0. Decisión de producto

Dos productos independientes sobre una plataforma compartida, con publicación curada y apps móviles nativas desde esta etapa:

- **Pandora's Projects** (B2B): infraestructura de creación y operación de proyectos para operadores, empresas y tenants.
- **Pandora's Marketplace** (B2C): infraestructura de descubrimiento y participación de usuarios.
- **Pandora's Platform**: capa compartida (identidad, seguridad, APIs, eventos, pagos, auditoría, analítica) que conecta ambas experiencias.
- **Canales de acceso:** web (Marketplace web), Telegram Mini App, iOS y Android. Consumen los mismos contratos de backend, pero no comparten indiscriminadamente sesiones, permisos ni capacidades.

Regla arquitectónica: **Projects no es el panel administrativo del Marketplace, y Marketplace no es una versión pública de Projects.**

Antecedente obligatorio: `feat/catalog-v1-api` quedó en **NO-GO para merge o despliegue** por bloqueantes de seguridad. La existencia de componentes y pruebas básicas no demuestra que esos bloqueantes estén resueltos; la nueva etapa debe partir de una auditoría de esa rama, no de una reconstrucción a ciegas.

## 1. Arquitectura objetivo

```text
PANDORA'S — Shared Platform Infrastructure
Identidad · Seguridad · APIs · Eventos · Pagos · Auditoría · Analítica
        │
        ├── B2B · PANDORA'S PROJECTS
        │   Operadores, empresas y tenants. Proyectos, configuración, contenido,
        │   agentes, ofertas, métricas y publicación.
        │
        └── B2C · PANDORA'S MARKETPLACE
            Usuarios y participantes. Descubrir, explorar, consultar, acceder,
            participar y dar seguimiento.
```

### Dominios principales

| Dominio | Responsabilidad |
|---|---|
| Identity | Identidad, autenticación, sesiones y vinculación de cuentas. |
| Project Registry | Registro de proyectos y tenants. |
| Catalog | Información pública de proyectos aprobados. |
| Curation | Revisión, aprobación, publicación y retirada. |
| Participation | Registros, accesos, membresías y participaciones. |
| Wallet & Payments | Vinculación de wallets y operaciones autorizadas. |
| Hermes | Asistencia contextual y gobernada. |
| Notifications | Notificaciones web, Telegram, iOS y Android. |
| Analytics | Actividad, atribución y conversión. |
| Audit | Evidencia de decisiones y operaciones sensibles. |

No convertirlos en microservicios desde el primer día: módulos con contratos claros dentro de la arquitectura actual; separación física sólo cuando exista razón de escala, seguridad u operación.

## 2. Pandora's Projects (lado operadores)

Módulos propuestos:

- **Projects Dashboard:** resumen de actividad, estado de proyectos, métricas y tareas pendientes.
- **Project Management:** configuración, información, responsables, documentos, identidad y capacidades.
- **Hermes:** configuración de agentes, conocimiento autorizado, herramientas, políticas y escalamiento.
- **Growth:** campañas, contenido, leads, pipeline, seguimiento y atribución.
- **Marketplace Submission:** preparación de la ficha pública, oferta, documentación y solicitud de revisión.
- **Project Analytics:** visitas, conversiones, participación y resultados propios del proyecto.

**Límite de permisos fundamental:** el operador puede proponer cambios a su ficha, pero **no publicar directamente** en el marketplace. La publicación necesita autorización de Pandora's. Flujo:

1. Tenant crea o actualiza su proyecto.
2. Tenant envía una versión para revisión.
3. Pandora's revisa información, condiciones, documentación y presentación.
4. Pandora's aprueba o rechaza.
5. Sistema publica la versión aprobada.
6. Tenant solicita nueva revisión si cambia algo sustancial.

Esto evita que un tenant modifique unilateralmente una oferta pública ya aprobada.

## 3. Pandora's Marketplace (lado usuarios)

No debe sentirse como un dashboard empresarial; producto de descubrimiento y participación.

Mensaje conceptual: **Discover what comes next.** — «Descubre proyectos, servicios y experiencias dentro del ecosistema Pandora's.»

Navegación conceptual:

- **Explorar:** proyectos destacados, categorías (Hermes, Growth, RWA), novedades y recomendaciones.
- **Mi espacio:** perfil, actividad, registros, accesos y participaciones.
- **Partners:** socios, comunidades y programas de referidos.
- **Hermes:** asistente contextual para explorar y resolver dudas.

Es representación conceptual, no una pantalla funcional ni un diseño final.

## 4. Curation Engine (publicación curada)

Dominio independiente; no basta un campo `published: true`: hace falta ciclo de vida, responsables, versiones y evidencia.

### Estados

```text
Draft → Submitted → InReview → ChangesRequested → Approved → Published
                                  ↘ Rejected
Published → UpdatePending → InReview
Published → Suspended → Archived
```

Estados: `Draft`, `Submitted`, `InReview`, `ChangesRequested`, `Approved`, `Rejected`, `Published`, `UpdatePending`, `Suspended`, `Archived`.

### Reglas

1. Un tenant sólo puede modificar sus propios borradores.
2. Un tenant nunca puede aprobar su propio proyecto.
3. La aprobación corresponde a un rol autorizado de Pandora's.
4. La ficha pública se genera desde una versión aprobada e inmutable.
5. Los cambios sustanciales requieren nueva revisión.
6. La suspensión debe poder ejecutarse rápidamente ante riesgos o incumplimientos.
7. Toda transición registra actor, fecha, motivo y versión.

### Modelo de datos inicial

| Entidad | Función |
|---|---|
| `Project` | Identidad y configuración del proyecto. |
| `ProjectVersion` | Snapshot de cada versión presentada. |
| `ProjectSubmission` | Solicitud de revisión. |
| `CurationReview` | Evaluación y resolución de Pandora's. |
| `CatalogListing` | Representación pública publicada. |
| `ListingCategory` | Clasificación Hermes, Growth o RWA. |
| `ProjectOffer` | Producto, servicio, acceso o mecanismo de participación. |
| `ParticipationRecord` | Registro del usuario y su relación con el proyecto. |
| `CurationAuditEvent` | Evidencia de cada acción de revisión. |

**Importante:** el catálogo público no consulta directamente tablas privadas de los tenants. Recibe un **DTO público** construido desde la versión aprobada, para evitar filtrar información interna por serialización o consultas amplias.

## 5. Arquitectura móvil nativa

Evaluar **React Native + Expo + TypeScript** para iOS y Android, siempre que sea compatible con el stack, dependencias e infraestructura existentes. No empezar con dos bases de código separadas.

Por qué React Native: una base compartida, ecosistema maduro, push notifications, deep links/universal links, autenticación/biometría/capacidades del dispositivo y posibilidad de compartir contratos, validaciones y lógica TypeScript cuando sea apropiado. La UI debe sentirse nativa, no una página web en contenedor.

Componentes:

| Componente | Responsabilidad |
|---|---|
| App Shell | Navegación, temas, estados y configuración. |
| Identity Client | Login, sesiones, recuperación y vinculación. |
| Marketplace Client | Catálogo, búsqueda y fichas públicas. |
| User Profile | Perfil y preferencias. |
| Participation Client | Registros, accesos y actividad. |
| Notification Client | Push y preferencias de notificación. |
| Wallet Adapter | Integración futura con wallet bajo autorización explícita. |
| Hermes Client | Asistencia contextual con permisos limitados. |

**Regla de arquitectura:** la app móvil nunca contiene secretos de servidor ni toma decisiones de autorización. El backend verifica identidad, permisos, ownership, tenant y estado. El cliente solicita; el servidor valida y decide.

### Relación entre canales

| Función | Web | Telegram | iOS / Android |
|---|---|---|---|
| Explorar catálogo | Sí | Sí | Sí |
| Ver ficha de proyecto | Sí | Sí | Sí |
| Perfil de usuario | Sí | Sí | Sí |
| Participación | Sí | Según capacidad | Sí |
| Notificaciones | Web push/email | Telegram | Push nativo |
| Wallet | Según integración | Según integración | Según integración |
| Hermes | Sí | Sí | Sí |

No asumir que las sesiones de Telegram se convierten automáticamente en sesiones web o móviles: la vinculación de identidad debe ser explícita, segura y revocable.

## 6. Identidad, seguridad y aislamiento

Principio rector: `Identity → Context → Capability → Policy → Execution`.

### Matriz de acceso propuesta

| Actor | Projects | Marketplace |
|---|---|---|
| Usuario final | Sin acceso administrativo | Explora y participa |
| Operador de tenant | Administra su proyecto | No aprueba publicaciones |
| Equipo del tenant | Acceso según rol | Sin permisos de curación |
| Curador Pandora's | Revisa y publica | Controla catálogo |
| Admin de plataforma | Control global autorizado | Control global autorizado |

### Bloqueantes técnicos antes de abrir el marketplace

- Aislamiento multi-tenant comprobado en API y consultas.
- Autorización real de acciones sensibles; no confiar en `tenantSlug` como identidad canónica.
- Autorización de operaciones por usuario y wallet cuando corresponda.
- Protección contra IDOR y manipulación de identificadores.
- Badges y credenciales verificables con respaldo real.
- Ausencia de fallbacks heredados que permitan saltarse controles.
- Enlaces externos y checkout validados y restringidos.
- Pruebas adversariales de acceso cruzado.
- Auditoría de publicación, suspensión y modificación de proyectos.

El NO-GO previo de catálogo sigue siendo condición de entrada. Se conservan las restricciones de la primera fase: **no modificar `/api/bootstrap`, no hacer migraciones ni tocar datos reales, trabajar en rama aislada hasta aprobación específica.**

## 7. Roadmap

| Fase | Trabajo | Entregable |
|---|---|---|
| **P0** | Repository & Architecture Audit: revisar monorepo/apps/paquetes, stack real web/Telegram, auditar `feat/catalog-v1-api`, dependencias reutilizables, bloqueantes y contratos. | Arquitectura actual y matriz de decisiones. |
| **P1** | Domain Separation: separar Projects y Marketplace, ownership y límites de módulos, modelos de proyecto/versión/publicación/participación, contratos API. | Contratos de dominio y arquitectura objetivo. |
| **P2** | Curation Engine: workflow de revisión, versionado de fichas, aprobación/publicación, suspensión/auditoría, catálogo público desde snapshots aprobados. | Pipeline de publicación curada. |
| **P3** | Marketplace Web: Explorar, detalle de proyecto, Mi Espacio, Partners, Hermes contextual. | Primera experiencia pública funcional. |
| **P4** | Native Mobile: React Native/Expo si el audit confirma compatibilidad, iOS/Android, identidad/API, navegación/catálogo, deep links y notificaciones. | Apps instalables de prueba. |
| **P5** | Participation & Payments: registros, accesos/membresías, participaciones, pagos habilitados, wallet/verificaciones según modalidad. | Flujos completos con autorización. |
| **P6** | Security & Controlled Launch: pruebas de aislamiento y adversariales, validación de pagos/permisos, pruebas en dispositivos, publicación gradual y monitorización. | Release aprobado y catálogo inicial curado. |

## 8. Estructura objetivo del monorepo

No imponer una estructura nueva sin inspeccionar la actual. Destino lógico:

```text
apps/
  projects-web/
  marketplace-web/
  marketplace-mobile/
  telegram-mini-app/

packages/
  identity/
  api-contracts/
  domain-projects/
  domain-catalog/
  domain-curation/
  domain-participation/
  hermes-client/
  growth-client/
  design-system/
  security/
  analytics/

services/
  api/
  curation/
  notifications/

docs/
  architecture/
  security/
  api/
  product/
  release/
```

No duplicar Hermes, Growth ni lógica de permisos dentro de cada aplicación: las apps son clientes de servicios y contratos compartidos. Tampoco crear un `projects-web` nuevo si el portal administrativo actual ya cumple esa función; en ese caso se adapta el nombre lógico, no se duplica el producto.

## 9. Líneas paralelas y aceptación móvil

**Línea A — Plataforma:** auditoría del catálogo, identidad y seguridad, Curation Engine, API pública del Marketplace, contratos de participación.

**Línea B — App móvil:** configuración React Native/Expo, navegación, design system móvil, autenticación contra contratos definidos, integración progresiva de catálogo y perfil.

**Convergencia:** Marketplace API estable + Mobile Client integrado. La app puede avanzar con mocks/fixtures de desarrollo, pero no simular que una operación real se completó cuando el backend no la autoriza.

Criterios de aceptación de la primera versión móvil: login/logout, recuperación de sesión, explorar catálogo, fichas públicas, perfil, registro/seguimiento de participaciones habilitadas, deep links desde web/Telegram, push con preferencias, manejo de errores/estados vacíos/conectividad, pruebas iOS/Android reales, sin credenciales ni secretos embebidos. Para tiendas: privacidad, permisos, políticas de contenido, información de pagos y requisitos de revisión de Apple y Google.

## 10. Fuera de alcance de la primera versión

1. Marketplace abierto donde cualquiera publique proyectos.
2. Sistema complejo de reputación y puntuación.
3. Token propio del marketplace.
4. Trading secundario o transferibilidad de participaciones.
5. Recomendaciones algorítmicas avanzadas.
6. Sistema de afiliados multinivel.
7. Wallet propia con custodia.
8. Automatización autónoma de operaciones financieras.

La primera versión debe probar tres cosas: que los proyectos pueden publicarse con control, que los usuarios pueden descubrirlos y que pueden completar una acción legítima dentro del ecosistema.

## 11. Siguiente paso (cuando se autorice)

No escribir código de la nueva app móvil todavía. Primero, documento de arquitectura ejecutable contrastado contra el repositorio real:

1. Auditoría del estado actual.
2. Arquitectura y límites de dominio.
3. Contratos API y modelo de publicación.
4. Inicio de app móvil.
5. Curation + Marketplace web.
6. Integración y pruebas.

---

## Anexo — Instrucción de discovery (READ-ONLY)

> **PANDORA'S — Marketplace Architecture Discovery**
>
> **Objetivo:** preparar la nueva etapa con dos experiencias independientes: (1) Pandora's Projects, administración y operación B2B de proyectos y tenants; (2) Pandora's Marketplace, descubrimiento y participación B2C. El marketplace tendrá publicación curada y se iniciará el desarrollo de apps nativas iOS y Android.
>
> **Instrucciones:** auditoría READ-ONLY del monorepo actual. No implementar cambios, no hacer migraciones, no modificar datos, no desplegar, no hacer merge y no alterar contratos existentes. Conservar `/api/bootstrap` intacto.
>
> **Inspeccionar:** estructura real de apps/packages/services; stack de frontend/backend/DB; `app.pandoras.finance`; Telegram Mini App y su autenticación; rama y cambios de `feat/catalog-v1-api`; `CatalogItemDto`, `GET /api/v1/catalog` y `ConsumerHomePage`; componentes de Explorar, Mi Espacio, Partners y Hermes; identidad/sesiones/wallets/autorización; separación y aislamiento de tenants; modelos de proyectos/ofertas/participación/pagos; notificaciones y deep links; tests, cobertura y bloqueantes de seguridad.
>
> **Evaluar:** compatibilidad real con React Native/Expo; qué lógica TypeScript puede compartirse entre web, Telegram y móvil; qué debe permanecer específico de cada cliente; separación Projects/Marketplace; publicación curada y versionado de fichas; contratos API faltantes; riesgos de seguridad.
>
> **Entregables:** A. Mapa de arquitectura actual. B. Inventario clasificado (implementado y verificado / implementado no verificado / parcial / pendiente / bloqueado). C. Matriz de seguridad y bloqueantes. D. Arquitectura objetivo respetando código y contratos existentes. E. Estructura de monorepo propuesta. F. Evaluación React Native/Expo. G. Roadmap por fases, dependencias y criterios de aceptación. H. Decisiones que requieren aprobación antes de implementar.
>
> **Restricción fundamental:** no confundir componentes existentes, pruebas unitarias o typecheck exitoso con seguridad de producción. No marcar bloqueantes históricos como resueltos sin evidencia verificable. No comenzar implementación; entregar primero diagnóstico y propuesta técnica.
