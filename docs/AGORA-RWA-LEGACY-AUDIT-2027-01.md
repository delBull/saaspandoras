# Agora — Auditoría RWA legacy S'Narai y cableado en Agora (2027-01)

**Estado:** verificado en producción (`app.pandoras.finance`) y en Agora local.
**Alcance:** confirmar qué funciones RWA del legacy siguen disponibles y cómo se enlazan desde la nueva ficha Agora de S'Narai.

## 1. Funciones legacy confirmadas (S'Narai)

| Función legacy | Dónde vive | Cómo funciona | Evidencia |
|---|---|---|---|
| **Acceso / membresía (Access Card)** | `/projects/snarai` (layout Access V2) | Botón “Obtener Acceso” en `ProjectSidebar` abre `AccessCardPurchaseModal`: lee `licensePrice()` del contrato de licencia `0xd2d5EcF7e2617ff900c22D70E24F7ca2cd2111dF` (Base 8453) y llama `mintWithPayment(1)` con wallet conectada; Access Card es gratuita (precio 0) | `AccessProtocolPage.tsx`, `AccessCardPurchaseModal.tsx`, `ProjectSidebar.tsx`; `/projects/snarai` → **200** |
| **Tickets / artefactos (fases de venta)** | `/projects/snarai` → “Fases de Venta” (`#phases-section-anchor`) | Lista fases de `w2eConfig.phases`; fase activa muestra “Adquirir Artefactos” y abre `ArtifactPurchaseModal`; “Ver Fases” hace scroll al ancla | `ProjectSidebar.tsx`; `/api/projects/snarai` devuelve `w2eConfig.phases`; anchor existe en sidebar |
| **DAO / gobernanza** | `/projects/snarai/dao` | `DAODashboard` + `DAOSidebar`; voting power/balance leídos del contrato de licencia (`getVotes`, `balanceOf`); gobernador `0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b` | `app/()/projects/[slug]/dao/page.tsx`; `/projects/snarai/dao` → **200** |
| **Beneficios** | modal `PerksModal` | Botón “Ver Beneficios / Tus Beneficios” | `ProjectSidebar.tsx` |
| **Ficha/evidencia RWA** | `/projects/snarai` | `protocol_version=2`, artifact `Access`, `registryContractAddress=0x6b12…6E56`, `registry`, `chainId=8453`, `deploymentStatus=deployed` | `/api/projects/snarai` → **200**, 42.8 KB JSON |

## 2. Orden funcional correcto (como se pidió)

1. **Acceso / membresía primero** → `/projects/snarai` (Access Card / acceso; requisito para beneficios y para participar).
2. **Adquirir tickets / artefactos** → `/projects/snarai#phases-section-anchor` (fases de venta; sólo fase activa y no agotada).
3. **Acceso al DAO** → `/projects/snarai/dao` (gobernanza con poder de voto derivado del contrato de licencia).
4. **Portal S'Narai** → `https://snarai.aztecaz.xyz` (sitio del tenant, evidencia/institucional).

## 3. Cableado nuevo en Agora

- **Web/iPad (`AgoraListingDetailClient`):** para `category === 'RWA_REAL_ESTATE'` muestra panel “ACTIVO REAL · RWA VERIFICADO” con los 3 botones en orden:
  1. `1 · OBTENER ACCESO / MEMBRESÍA` → `/projects/snarai`
  2. `2 · ADQUIRIR TICKETS / ARTEFACTOS` → `/projects/snarai#phases-section-anchor`
  3. `3 · ENTRAR AL DAO` → `/projects/snarai/dao`
  - Nota: funciones on-chain gestionadas por el protocolo S'Narai; Agora sólo enlaza y muestra evidencia.
- **Ficha de tenant:** `/marketplace/tenant/snarai` (perfil de tenant con media y ofertas).
- **Ficha destacada:** `snarai` es `featured=true`, `icon_url=https://app.pandoras.finance/brands/snarai/logo-gold-transparent.png`, `cover_url=https://app.pandoras.finance/images/snarai_cov.png`; `toMarketplaceListingDto` resuelve IPFS como fallback.
- **Ofertas (`/api/v1/catalog`):** S'Narai es la única oferta disponible; los 3 tenants nuevos “Próximamente” quedan excluidos hasta liberar acceso.
- **App nativa:** próxima compilación incluirá el mismo panel RWA y el filtro de Ofertas con `ACCESS_LICENSE`/`B2B_SERVICE`; el build 5 ya consume la API actualizada (media de S'Narai visible; teasers Próximamente visibles).

## 4. Límites y siguientes pasos

- Las transacciones (mint Access Card, compra de artefactos, voto) se ejecutan en las páginas legacy con wallet conectada; **no** se duplican contratos ni lógica de firma en Agora.
- Las páginas legacy son el protocolo existente; el rediseño light/dark aplica a Agora, no se reescribió el protocolo RWA en esta iteración.
- **Otros tenants (Forge/Rabbitty/Ark):** no son RWA; su acceso/membresía/credenciales se diseñará distinto cuando se liberen. No se reutiliza el flujo RWA de S'Narai.
- Pendiente de verificación con wallet real en dispositivo: ejecutar mint de Access Card y compra de artefactos desde el enlace Agora (la ruta y los contratos responden; la firma requiere wallet del usuario).


## 5. Actualización 2027-01-01 — acciones dentro de Agora

- **Header/footer:** logo solo wordmark (`agora by PANDORAS`), sin símbolo, con versiones light/dark.
- **`/marketplace/snarai`:** las acciones RWA ya no salen a `/projects/...`:
  - **Acceso / membresía:** modal `AccessCardPurchaseModal` dentro de Agora (misma llamada `mintWithPayment(1)` al contrato de licencia).
  - **Tickets / artefactos:** fases activas y `ArtifactPurchaseModal` dentro de Agora (mismo motor de ejecución legacy).
  - **DAO:** link a `/marketplace/daos/snarai`.
- **`/marketplace/daos`:** tarjetas clickeables y botón `ENTRAR AL DAO`.
- **`/marketplace/daos/[tenantSlug]`:** vista canónica Agora del DAO (shell light/dark, tokens `--ag-*`, `ConnectButton`, `DAODashboard` + `DAOSidebar` reutilizados con capa visual Agora). Incluye resumen, propuestas/votación, miembros, foro, beneficios, docs y ayuda.
- **`/projects/snarai/dao`:** redirige a `/marketplace/daos/snarai` como alias de compatibilidad.
- **App nativa:** `governance` y ficha RWA abren las rutas Agora en navegador in-app (`expo-web-browser`): acceso → `?action=access`, artefactos → `?action=artifacts`, DAO → `/marketplace/daos/<slug>`.
- **Verificación:** pendiente firma real con wallet en dispositivo; lecturas on-chain y rutas validadas en local. Producción requiere deploy web.
