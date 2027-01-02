# Agora — Participation Engine: cómo atraer inversionistas y participantes a los tenants (2027-01)

**Estado:** `SPECIFICATION / CREATIVE PRODUCT PROPOSAL` — documentado para ejecutarlo cuando sea viable (deferred por indicación de Marco 2027-01-02). Sin contratos nuevos ni implementación en esta iteración.
**Pregunta:** además de tener acceso/membresías on-chain, ¿qué hace que alguien venga a Agora, vea los tenants y **quiera participar** (sin convertirlo en esquema financiero ni prometer rendimientos)?

> Nota de priorización: este documento es la propuesta global de Agora Passport (para retomar cuando el core de tenants/credenciales esté en producción). El detalle por tenant de valor, membresía y propósito de blockchain está en `docs/AGORA-TENANT-VALUE-MEMBERSHIP-BLOCKCHAIN-2027-01.md`.

## 0. Tesis

La gente no viene por “otro token”. Viene por **acceso real, estatus verificable, utilidad entre marcas, transparencia y comunidad**. El activo más escaso de Agora es la **confianza curada**; el motor de participación es convertir esa confianza en un recorrido con recompensas no financieras y prueba verificable.

> **Regla:** nada de rendimientos garantizados, tokens especulativos transferibles ni pagos por rescatar/votar. Las recompensas son acceso, utilidad, reputación no transferible y experiencia.

---

## 1. El producto central: **Agora Passport**

Un “pasaporte” de participación único por persona (email/Apple/Google + wallet opcional) que atraviesa los 4 tenants y la comunidad:

- **Identidad sin fricción:** Apple/Google/email/passkey; wallet embebida o externa opcional.
- **Credenciales no transferibles (SBT/off-chain):** participante verificado, early supporter, coach, operador, Arker, holder S'Narai, miembro de comunidad.
- **Nivel de participación (no financiero):** se gana haciendo cosas reales (perfil completo, demo, feedback, referido válido, asistencia a sesión, voto de roadmap), no comprando.
- **Portabilidad:** el mismo pasaporte sirve para perks en Forge, Rabbitty, Ark, S'Narai y eventos Agora; el usuario es dueño de sus credenciales y puede mostrar solo lo que quiera.
- **Privacidad:** email/PII fuera de cadena; on-chain sólo hash/identificador de credencial y vigencia.

## 2. Mecánicas creativas (con utilidad real, no promesas)

### 2.1 **Founding Circle de Agora** (primeros N participantes reales)
- **Qué es:** pase soulbound “Founding Participant / Early Builder” para las primeras personas que completen acciones reales (no compra).
- **Beneficios reales (definir con cada tenant):** acceso anticipado a funciones, sesiones de Q&A con founders, prioridad en demos/implementaciones, créditos o descuentos reales en tenants participantes, rol especial en Discord, voto consultivo en roadmap.
- **Reglas:** cupo transparente y real (no falsa escasez), sin reventa, sin valor financiero; se puede revocar por abuso.
- **Por qué atrae:** estatus + acceso + pertenencia; no es una inversión.

### 2.2 **Missions / Proof of Participation** (gamificación con prueba)
Cada acción real suma evidencia y desbloquea insignias/beneficios:
- Completar perfil Agora y preferencias → `Perfil verificado`.
- Probar el tenant y dejar feedback estructurado → `Early Tester` (Forge/Ark/Rabbitty).
- Asistir a demo/town hall (registro real) → `Comunidad`.
- Referir un builder/negocio válido (con consentimiento y cierre verificado) → `Connector`.
- Votar/participar en señal de roadmap o DAO → `Gobernanza`.
- S'Narai: completar evidencia/due diligence o asistir a sesión informativa → `Diligence`/`Owner` (sin prometer rendimiento).
- **Anti-sybil:** una credencial por persona/tenant, acciones verificadas server-side, rate limit, revisión humana de hitos altos.
- **Recompensa:** insignia + puntos de participación (off-chain) + perks reales; nunca cash ni token transferible.

### 2.3 **Tenant Launch / Founding Passes** (SBT por tenant)
- **Forge OS — Founding Coach / Athlete Pass:** badge soulbound + visibilidad prioritaria en explorador/roadmap + acceso a retos/eventos; Coach Credential para coaches verificados.
- **Rabbitty — Founding Operator/Business Pass:** badge de negocio activo + comunidad de operadores + prioridad en implementaciones y sesiones; sin redes sociales, se activa por email/WhatsApp consentido y panel.
- **Ark — Arker Credential / Impact Badge:** credencial gratuita de Arker, insignias por adopción/voluntariado/apadrinamiento verificado; acceso a comunidad y beneficios no financieros; nunca pagos por rescate ni HAF.
- **S'Narai — Access Card + Artifacts (ya existente):** acceso soulbound + artefactos transferibles 1=1 voto; añadir `Diligence Stamp` soulbound para quien complete NDA/evidencia/POF (sin derecho económico adicional).

### 2.4 **Agora Verified Tenant Registry + Proof of Build** (confianza para inversionistas)
Un registro público (on-chain + espejo DB) donde cada tenant tiene una entrada verificable:
- Perfil canónico (hash/IPFS de la ficha y evidencia), estado de curaduría, contratos de credenciales, links oficiales.
- **Proof of Build:** hitos reales atestiguados por Agora/tenant (versiones publicadas, integraciones, uptime/uso agregado, certificaciones) — sin métricas inventadas.
- **Diligence Stamps (no financieros):** participante completó lectura de evidencia, NDA/POF, sesión con founder; útil para S'Narai y futuros Private Deals.
- **Por qué atrae inversionistas:** menor costo de confianza; ven evidencia, progreso y comunidad activa, no sólo promesas.

### 2.5 **Comunidad y gobernanza como experiencia**
- Discord (ya cableado): roles por credencial (Founding/Arker/Coach/Operator/S'Narai), canales por tenant, AMAs, town halls.
- Señales de roadmap off-chain por tenant (ya existe `governance_events`); S'Narai sigue on-chain con `W2EGovernor`.
- “Miembro del mes” / showcases reales con consentimiento (no inventar casos).

### 2.6 **Embajadores y referidos con atribución verificable**
- Enlaces UTM + referidos con consentimiento; recompensa = créditos/beneficios/insignias y acceso, no comisión financiera de inversión.
- Programa especial para builders/operadores que traen un tenant o un caso real.

## 3. El embudo que hace que “vean los tenants y quieran participar”

```
1. Descubre Agora (contenido, App Store, Discord, boca a boca)
2. Explora marketplace curado + fichas con evidencia + Proof of Build
3. Crea gratis su Agora Passport (Apple/Google/email; wallet opcional)
4. Completa 1–3 missions reales → desbloquea Founding/Passport badge + perks
5. Entra a la comunidad/Discord del tenant → participa en roadmap/demos
6. Si es comprador/operador: activa acceso/membresía real en el tenant
7. Si es inversionista/participante RWA: evidencia + Diligence Stamp + DAO S'Narai
8. Si es builder: solicita publicar su tenant en Agora (curaduría)
```

Cada paso deja una señal medible (perfil, credencial, evento, lead consentido) y una notificación in-app; no se paga por atención, se gana acceso y estatus.

## 4. Qué va primero (fases)

| Fase | Entregable | Cuándo |
|---|---|---|
| **A (ahora, sin contratos nuevos)** | Agora Passport off-chain + perfil/readiness + notificaciones + Discord roles + missions básicas + Founding Circle (lista y perks definidos con tenants) | Al cerrar deploy actual |
| **B** | `TenantAccessPass` SBT por tenant en Base + emisión tras acceso/pago confirmado + badge en Agora | Cuando cada tenant tenga flujo de acceso real + legal |
| **C** | Agora Verified Tenant Registry + Proof of Build + Diligence Stamps (S'Narai y Private Deals) | Con 3 tenants activos y evidencia real |
| **D** | Gobernanza on-chain opcional / reputación cross-tenant / programa embajadores | Con demanda y marco legal |

## 5. Guardrails legales y de confianza

- Nada de rendimientos, plusvalía garantizada, “invierte aquí”, pagos por votar/rescatar o tokens transferibles especulativos.
- SBT soulbound sin valor de mercado; beneficios definidos por cada tenant y sujetos a disponibilidad real.
- PII/PHI fuera de cadena; consentimiento y baja; anti-sybil; no vender “verificación”.
- Métricas honestas: si falta dato → `UNKNOWN`; no inflar cifras para atraer.

## 6. North Star

**Participantes activos con Passport verificado + tenants con credenciales/miembros activos + leads calificados + participación en gobernanza/eventos.** Éxito = un inversionista/operador entiende el valor en <5 minutos y encuentra un siguiente paso real (demo, acceso, evidencia o comunidad), no una promesa de rendimiento.
