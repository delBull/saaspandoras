# Agora — Benchmark ligero de OpenSea (2027-01)

Revisión de opensea.io (home/docs pública, 2026-12-31) para tomar ideas de UX sin copiar su modelo NFT/trading ni convertirlo en un marketplace cripto genérico. Agora es especializado: curaduría humana + verticales reales + wallet/PBOX + Hermes.

## Qué vale la pena adaptar (ligero)
1. **Teasers / Drops / “Próximamente”**: OpenSea tiene Drops (mints próximos). Agora ya usa `Próximamente` en fichas no disponibles; siguiente paso: sección “Próximos lanzamientos” con fecha/estado real y sin venta.
2. **Badges/verificación visible**: mostrar estado de curaduría (tenant, evidencia, on-chain, próximamente) en ficha y card; nunca “verificado” sin revisión.
3. **Página de tenant/colección**: un tenant con varias ofertas (SaaS, membresía, certificado, Shop) como perfil con historia, evidencia y productos; hoy Agora tiene ficha por listing; evolucionar a tenant page.
4. **Watchlist/favoritos**: ya implementado en app y web; añadir “sigue este tenant” cuando exista página de tenant.
5. **Actividad/provenance**: feed simple de eventos reales (tenant publicado, ficha actualizada, claim confirmado, credencial emitida); útil para confianza, sin métricas inventadas.
6. **Filtros por atributos/facetas**: alinear con la taxonomía de 6 ejes (tipo, vertical, acceso, entrega, verificación, estado regulatorio); chips simples antes de filtros avanzados.
7. **Perfil/wallet del usuario**: OpenSea muestra colección y actividad de la wallet; Agora ya tiene perfil/avatar/wallet/PBOX/transacciones; se puede añadir “mis credenciales/pases” cuando existan SBT.
8. **Estudio de creador/emisor (OpenSea Studio)**: versión Agora *Tenant Studio* para que un tenant cree su ficha y, más adelante, emita pases/credenciales con aprobación de Agora; sin despliegue libre de tokens.
9. **API/LLM-friendly (OpenSea MCP/llms.txt)**: exponer catálogo Agora y contratos de listing en `llms.txt`/API para Hermes y agentes; ya existe API v1, falta documentación pública y `llms.txt` de Agora.
10. **Móvil nativo + web coherentes**: OpenSea app/web; Agora ya sincroniza app nativa y web/iPad en light/dark.

## Qué NO copiar
- **Tokens/swaps/perps/memes/top traders**: fuera del alcance de Agora; riesgo regulatorio y ruido.
- **Subastas, ofertas especulativas, royalties complejos, trading de coleccionables**: no aportan a la curaduría de SaaS/RWA/impacto.
- **Multi-chain masivo**: Agora usa Base para utilidad; no abrir cadenas sin caso.
- **Mint libre sin curación**: contradice la curaduría humana y la seguridad.

## Implementado en esta iteración (light)
- Próximamente/teasers + sección “Próximos lanzamientos”.
- Badges/estado y filtros `Todos / Disponibles / Próximamente`.
- Tenant page `/marketplace/tenant/[tenantSlug]`.
- Watchlist/favoritos.
- Feed de actividad pública anónima `/marketplace/activity` + `/api/v1/marketplace/activity`.
- API pública documentada en `/llms.txt`.
- Perfil/wallet/PBOX/transacciones ya existentes.
- Web/iPad light + dark mode con toggle.
- S'Narai con panel RWA legacy (acceso/membresía → tickets/artefactos → DAO).

## Qué falta en Agora (prioridad)
1. Deploy de la web/iPad nueva (light + dark + vistas sincronizadas + RWA panel).
2. App Privacy labels (manual ASC) + subir capturas iPad 13" + submit; pruebas autenticadas TestFlight.
3. Tenants Forge/Rabbitty/Ark en modo **Próximamente** (ya en DB; sin acceso ni oferta en `/catalog`); liberar cuando membresías/accesos/credenciales estén listos.
4. Tenant Studio / credenciales SBT (fase siguiente, no en esta iteración).
5. Verificar con wallet real: mint Access Card / fases / DAO de S'Narai desde Agora.
