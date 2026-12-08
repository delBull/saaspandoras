# Web3 y nuevas fuentes de leads: qué conviene

Preparado el 8 dic 2026. Análisis, sin ejecución. Extiende
`HERMES-SCRAPING-FEASIBILITY.md` (22 nov) con canales web3 y dos fuentes nuevas.

---

## 1. Canales web3, ordenados por retorno real

| Canal | Qué aporta | Costo | Esfuerzo | Veredicto |
|---|---|---|---|---|
| **Farcaster / Warpcast** | comunidad cripto-nativa con dinero; canales `/rwa`, `/realestate`; *frames* que capturan correo sin salir de la app | gratis (API pública; Neynar opcional) | medio | **sí, segundo canal** |
| **Telegram** | ya existe `t.me/snaraiassit_bot`; es donde vive el inversor LATAM | gratis | bajo | **sí, integrarlo al embudo** |
| **Paragraph** (paragraph.xyz) | long-form institucional on-chain; ideal para el dossier y las cartas mensuales | gratis | bajo | **sí, contenido de fondo** |
| **Galxe / Zealy** | quests con credencial: wallet + correo a cambio de una acción | gratis (plan básico) | medio | **sí, para captar** |
| **Lens** | grafo social abierto | gratis | medio | después |
| **Zora** | acuñar la portada del dossier como pieza | gas mínimo | bajo | experimental |
| **Mirror** | menos activo tras su cambio | — | — | no |

### El que más rinde: Farcaster

No por moda, por mecánica: un *frame* permite **capturar el correo dentro del
feed**, sin salir a una landing. Con el endpoint que ya existe:

```text
frame de Farcaster → correo → POST /api/v1/public/email-consent → secuencia
```

Es el mismo embudo de `/c/<slug>`, con otra puerta de entrada. Requiere: cuenta,
un frame servido desde el dashboard y una acción clara ("te mando el contrato
tipo"). Nada de promesas de rendimiento.

## 2. Fuentes de scraping nuevas (con datos verificables)

| Fuente | Qué se obtiene | Costo | Nota |
|---|---|---|---|
| **SEC Form ADV (IAPD)** | asesores registrados, AUM, si atienden a family offices | gratis, público | **la mejor fuente nueva**: estructurada y citable |
| **AMEXCAP** | directorio de fondos de capital privado en México | gratis | el equivalente local para `PATIENT_CAPITAL` |
| **Agendas de conferencias** (IHIF, ALIS, Meet the Money) | nombres con cargo de corporate development | gratis | señal de "quién compra" |
| **SEC EDGAR full-text** | consolidadores y cotizadas | gratis | ya implementado |
| Google News RSS | titulares de deals | gratis | ya implementado; no trae cuerpo |

El módulo de prospección ya soporta `corporate`, `sec`, `press` y `search`. Añadir
`adv` y `directory` es **un colector nuevo cada uno**, con el mismo contrato
(`RawCandidate` + `source_url` obligatoria). No hay que tocar el runner.

### Lo que NO se hace

- **LinkedIn**: va contra sus términos y termina en bloqueo de cuenta.
- **DM en frío a wallets**: el holder de un token RWA no dio su contacto. Se puede
  analizar en público (quién tiene qué), no escribirle sin consentimiento.
- **Listas compradas**: queman el dominio y el número.

## 3. Análisis on-chain: para qué sí

```text
sí     verificar que una wallet tiene credencial o emisión (lectura)
sí     contar holders de una colección para decidir dónde poner el siguiente drop
no     escribir a un holder sin que haya pedido contacto
```

Hoy `nft_ownership_cache` está vacío y `visitor_credentials` no existe en la base:
antes de sumar canales, el web3 propio tiene que ser **verificable**.

## 4. Lo que conviene construir, en orden

| # | Pieza | Por qué | Esfuerzo |
|---|---|---|---|
| 1 | Colector `adv` (SEC Form ADV) | es la mina de family offices y no depende de nadie | 2–3 días |
| 2 | Colector `directory` (AMEXCAP + agendas) | señal local, con cargo y nombre | 1–2 días |
| 3 | Frame de Farcaster que capture correo | segunda puerta al embudo, sin landing | 2 días |
| 4 | Telegram dentro del embudo | ya hay bot; falta el enlace y la atribución | 1 día |
| 5 | Quest en Galxe (credencial de visitante) | convierte comunidad en contacto identificable | 1–2 días |
| 6 | Paragraph para las cartas | contenido de fondo, no de feed | 1 día |

## 5. La regla que no cambia

Un canal nuevo **no** cambia la autoridad: captar correo es consentimiento
explícito; escribir a un prospecto institucional sigue siendo una decisión humana
aprobada. Automatizar el envío a un ADV es la forma más rápida de quemar el
dominio que acabamos de ordenar.

## 6. Decisiones tomadas (8 dic 2026)

```text
Farcaster        después, cuando el correo esté corriendo
búsqueda        targetUrls + SEC ADV + AMEXCAP (sin llave de Brave por ahora)
```

Siguiente pieza de código: el colector `adv` (SEC Form ADV) reutilizando el
contrato de `RawCandidate`; después `directory` (AMEXCAP + agendas).
