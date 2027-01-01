# Tenant Playbook — `forge-os`

> Hereda de: `docs/AGORA-TENANT-HERENCIA-ADDONS-2027-01.md` (2027-01) y `docs/AGORA-TENANT-PRODUCTS-ACCESS-MEMBERSHIPS-2027-01.md`.
> Estado: `DRAFT` (no publicar promoción hasta aprobación del tenant y gate de liberación).

## 1. Identidad y encuadre
- **Nombre público:** Forge OS
- **Dueño/aprobador:** equipo Forge OS (`support@forgeos.fitness`)
- **Tipo de oferta Agora:** `SAAS` + `MEMBERSHIP` + `CERTIFICATE`
- **Vertical:** `FITNESS`
- **Modelo de acceso:** `SUBSCRIPTION` (Forge Pass/Coach Pro/Box OS) + `FREE` (cuenta, `/nivel`, Forja) + `SERVICE` (implementación)
- **Entrega:** `APP` + `WEB` + `TEAM`/B2B
- **Verificación:** `TENANT_VERIFIED`; credenciales `ONCHAIN_ISSUED` (SBT, fase posterior)
- **Estado regulatorio:** `UTILITY_ONLY` / `NOT_FINANCIAL`

## 2. Promesa y límites
- **Qué es:** sistema operativo de entrenamiento híbrido para atletas, coaches y boxes (programación, ejecución, memoria, CORTEX, explorador de coaches, gestión de Box).
- **Qué NO es:** suplemento, plan médico/nutricional, token, inversión, promesa de resultados físicos.
- **Para quién sí:** atletas que ya entrenan, coaches que buscan alumnos, boxes/gimnasios que quieren operar.
- **Para quién NO:** quien busca resultados garantizados o asesoría médica.
- **Evidencia:** `https://forgeos.fitness`, `/coaches`, `/nivel`, `/tecnica`, `/forja`, `/updates`; modelo de 10% sólo sobre pagos confirmados de coaching.
- **Prohibiciones de copy:** no prometer PRs/resultados, no decir “inversión”, no inventar usuarios/métricas.

## 3. Ficha Agora
- **Slug:** `forge-os` (categoría `FITNESS`)
- **Aisle:** “Entrenar con sistema”
- **CTA propuesto al liberar:** `Probar Forge` (`OPEN_APP`) / `Explorar coaches` (`VIEW_PROJECT`) → `https://forgeos.fitness`
- **Lead magnet:** calculadora `/nivel` y Forja Técnica
- **UTM base:** `utm_source=agora&utm_medium=listing&utm_campaign=agora-forge-os-2027-q1&utm_content=...`

## 4. Oferta
| Oferta | Qué incluye | Precio |
|---|---|---|
| Forge Free | cuenta, nivel, Forja, explorador | $0 (existente) |
| Forge Pass | programación adaptativa, CORTEX, memoria, retos | **PROPUESTA** $9.99/mes o $79/año (validar) |
| Coach Explorer | perfil y contacto gratis; 10% por pago confirmado | **EXISTENTE** 10% |
| Coach Pro | dashboard avanzado + Coach Credential | **PROPUESTA** $19/mes (validar) |
| Forge Box OS | licencia por box | **PROPUESTA** desde $49/mes (validar) |
| Implementación | migración/capacitación | **PROPUESTA** desde $490 (validar) |

## 5. Accesos y credenciales (SPEC)
- **Forge Pass:** suscripción real en Forge; badge de miembro en Agora sólo con estado 2xx del tenant.
- **Forge Coach Credential (SBT):** coach verificado con perfil completo, identidad y acuerdo 10%; no transferible; revocable.
- **Forge Pass SBT (opcional):** insignia de miembro vigente; caduca con el periodo; sin valor económico.

## 6. Copy kit
- **Hooks:** “Tu entrenamiento no necesita otra app de rutinas: necesita memoria.” / “Si tu coach te manda el plan por PDF, esto no es para ti.” / “Programa, ejecuta, recuerda: el bucle que casi nadie mide.”
- **Caption base:** “Forge OS ordena programación, ejecución y memoria para atletas, coaches y boxes. Publica tu perfil de coach gratis; Forge sólo cobra 10% cuando cobras.”
- **Keywords:** sistema de entrenamiento híbrido, programación CrossFit online, coach híbrido, gestión de box, calculadora de nivel fitness.
- **Canales:** social sí, SEO/AEO, Google, email/WhatsApp consentido, partners/boxes.

## 7. Hermes y Growth
- **Hermes:** diferencia Free/Pass/Coach/Box; no cotiza fuera de lista, no promete resultados, no da consejo médico; handoff a soporte Forge.
- **Growth:** funnel alcance → `/nivel` → registro → primera sesión → Pass/Coach Pro; consentimiento y UTM.

## 8. Métricas
- **North Star:** atletas activos semanales; coaches con primera sesión pagada; boxes activos.
- **Datos semana 1–4:** `UNKNOWN` hasta liberar ficha y medir.
