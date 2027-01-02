# Agora — TestFlight link y estrategia de beta testers (2027-01-02)

**Link público TestFlight:** https://testflight.apple.com/join/juyDQ2Eg
**Verificado:** HTTP 200 (2027-01-02).
**App:** Agora — By Pandora's · bundle `finance.pandoras.agora` · build iOS 11 (`7c042dcd-f850-42a0-9e13-967314ab16ba`, submission `eae77f38-3b53-48f8-98a7-d906ccf7c455`).
**Guardado para arrancar mañana** junto con los 5 puntos de `docs/AGORA-PROD-STATUS-2027-01-02.md`.

---

## 1. Objetivo de la beta

Conseguir **testers reales y de calidad** que prueben el flujo completo de Agora y den feedback accionable antes de App Store:
1. Instalar TestFlight y abrir Agora.
2. Ver onboarding sin fricción (Apple/Google/email o explorar sin cuenta).
3. Explorar fichas de S'Narai, Forge OS, Rabbitty, Ark; abrir enlaces/redes/Discord.
4. Iniciar sesión, ver wallet/PBOX, notificaciones, perfil/avatar, referidos.
5. Reportar bugs/UX en un canal definido (Discord/WhatsApp/formulario).

**No** es objetivo de esta beta: prometer acceso/pago real a los 3 tenants que aún están en teaser, ni regalar tokens/rendimientos.

---

## 2. Viabilidad de canales (honesto)

| Canal | Viabilidad | Costo/esfuerzo | Calidad esperada | Cuándo usarlo |
|---|---|---|---|---|
| **Comunidad propia** (Discord Pandora's/S'Narai, WhatsApp/email consentido, contactos) | **Alta** | Bajo | Alta | Semana 1: primeros 30–50 testers |
| **Instagram** (Reels/Stories, link en bio + sticker) | **Media-alta** | Medio | Media (requiere CTA claro y segmento LATAM/México) | Semana 1–2: 1 reel de onboarding + historia con link; medir clics con link corto/UTM a landing |
| **X / Twitter** (hilo + post fijado + comunidades cripto) | **Alta** | Bajo | Media-alta en web3 | Semana 1: hilo “Agora beta” + link TestFlight |
| **Farcaster / Warpcast** | **Media** | Bajo | Alta si hay builders/web3 | Semana 1–2: cast corto + canal; audiencia pequeña pero afín |
| **Discord de terceros / comunidades web3** | **Media** | Bajo-medio | Variable; riesgo spam/reglas | Sólo con permiso del server y aporte real, no spam |
| **Plataformas de quests** (Galxe, Zealy, Layer3, Guild.xyz) | **Media-baja al inicio** | Medio | Riesgo de sybil/bots y testers que sólo buscan reward | Sólo si hay recompensa real no financiera (rol/insignia/badge/perks) y presupuesto de moderación; no pagar por instalar |
| **Product Hunt / directorios beta** | **Baja para beta cerrada** | Medio | Variable | Mejor para lanzamiento público, no para TestFlight |
| **Beta testing communities** (r/TestFlight, Indie Hackers, grupos de founders) | **Media** | Bajo | Media | Semana 2 si falta volumen |
| **Tenants/aliados** (Forge coaches, Ark organizaciones, Rabbitty restaurantes, S'Narai comunidad) | **Alta** | Bajo | Muy alta | Semana 1–2: embajadores por tenant con mensaje propio |
| **Paid ads** | **No recomendado ahora** | Alto | Baja para beta | No usar: pagar instalaciones de TestFlight no garantiza feedback real |

### Conclusión de viabilidad
- **Sí es viable** una beta pequeña y curada con link TestFlight + comunidad propia + IG/X/Farcaster + aliados de tenants.
- **No conviene** abrir a plataformas de quests con recompensas financieras ni comprar tráfico; atraen sybil/bots y ensucian métricas.
- TestFlight no da atribución por tester: usar **link corto/landing con UTM** hacia el link TestFlight y un formulario/Discord de feedback; medir clics, no atribuir instalaciones exactas.

---

## 3. Plan de beta (arranque mañana)

### Día 1 — Kit de beta
- [ ] Landing/aviso simple (o sección en `/marketplace`/web) con el link TestFlight, qué probar y formulario/Discord de feedback.
- [ ] Link corto/UTM (`?utm_source=testflight&utm_campaign=agora-beta-2027-01`) para medir clics por canal (el clic a TestFlight no lleva UTM, pero el origen sí se registra en la landing).
- [ ] Mensaje base para comunidades:
  > “Estamos en beta cerrada de Agora — By Pandora's en iOS. Entra sin frase semilla, explora S'Narai, Forge OS, Rabbitty y Ark, y dinos qué rompe o qué falta. TestFlight: https://testflight.apple.com/join/juyDQ2Eg”
- [ ] Canal de feedback: `#agora-beta` en Discord (o WhatsApp/formulario consentido) con plantilla: dispositivo, iOS, paso, esperado vs real, captura opcional (sin datos sensibles/llaves).
- [ ] Rol `Beta Tester` en Discord (no financiero; opcional).
- [ ] Lista de 30–50 invitados directos (comunidad actual + aliados tenats) con mensaje personalizado.

### Semana 1 — 50–100 testers
- Invitar directo a comunidad propia + 1 post X + 1 Reel/story IG + 1 cast Farcaster + aliados de tenants.
- Revisar feedback diario, priorizar bugs P0/P1, publicar build 12 sólo si hay fixes críticos.
- Medir: activaciones (instalación→onboarding→login→ficha→perfil), feedback por paso, bugs por dispositivo.

### Semana 2 — ampliar sólo si la calidad es buena
- Si hay bugs críticos: pausar promoción y corregir.
- Si va bien: abrir a comunidades web3 con reglas (sin spam) y evaluar un quest simple con recompensa no financiera (rol/insignia/perks), nunca pago por instalar ni token.
- CTA de App Store sólo cuando build estable y ficha lista.

---

## 4. Guardrails
- No promocionar acceso/pago de Forge/Rabbitty/Ark hasta liberar su flujo real.
- No pedir capturas con datos personales/wallet/llaves; no pedir frases semilla (Agora no usa frase semilla).
- Cumplir reglas de TestFlight/App Store: no vender la beta ni prometer funciones que no existen; el feedback no es obligatorio para usar la app.
- Nada de recompensas financieras, tokens, apuestas o “gana dinero”.
- Respetar reglas de cada comunidad/Discord/plataforma; pedir permiso antes de publicar.

## 5. Métricas mínimas (sin inventar)
- Clics a landing/TestFlight por canal (UTM).
- Testers que completen onboarding y lleguen a una ficha.
- Nº de feedback accionable y bugs únicos por severidad.
- Retención D1/D7 aproximada (si se mide) y NPS cualitativo.
- Si falta dato: `UNKNOWN` / `N/D`.
