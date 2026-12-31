# Agora iOS · capturas App Store (iPhone 17 Pro Max, 6.9")

- Formato: **1320 × 2868 px PNG** (capturas reales del simulador iPhone 17 Pro Max, iOS 26.5, status bar 9:41).
- Build capturado: simulador EAS `cccff65c-6834-48d5-8c75-e5d5203878d5` (commit `85f6bf26d`); la UI de estas pantallas no cambia con el logo final (el icono/splash se actualiza en el build de distribución).
- Orden sugerido para App Store Connect:
  1. `01-inicio.png` — Home / descubre el ecosistema.
  2. `02-catalogo.png` — Catálogo curado con búsqueda y filtros.
  3. `03-ofertas.png` — Oportunidades y participación con evidencia verificada.
  4. `04-daos.png` — Gobernanza / espacios DAO.
  5. `05-wallet.png` — Onboarding sin fricción de Agora Wallet (email/Apple/Google).
  6. `06-hermes.png` — Hermes, guía IA de lectura (gate de inicio de sesión).
- `05-detalle-snarai.png` se excluyó de la carpeta final porque el portal de S'Narai usa imagen `ipfs://` y la portada salía vacía en el build de simulador; se corrigió el fallback en código (`listing/[slug].tsx`) para el próximo build.
