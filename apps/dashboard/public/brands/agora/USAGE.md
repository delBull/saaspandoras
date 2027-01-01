# Agora — Guía de Uso (USAGE.md)

## 1. Selección de versión
- **Web / App / Reels en modo oscuro:** usa `agora-master-dark.svg` o `agora-brand-lockup-tagline.svg`.
- **Documentos / PDF / fondos claros:** usa `agora-master-light.svg`.
- **Espacios cuadrados o portadas verticales:** usa `agora-stacked-dark.svg`.
- **Favicon, app iOS/Android o header compacto:** usa `agora-app-icon.svg` o `agora-symbol.svg`.
- **Fotos de perfil en redes sociales:** usa `agora-social-avatar.svg`.
- **Sellos, facturas o una sola tinta:** usa `agora-monochrome-black.svg` o `agora-monochrome-white.svg`.
- **Onboarding, empty states y comunidad:** usa `agora-mascot.svg`.

## 2. Área de resguardo y tamaño mínimo
- Mantén un margen libre mínimo equivalente al ancho de uno de los arcos del símbolo alrededor del logo.
- Tamaño mínimo digital:
  - Símbolo solo: `24 px` de ancho.
  - Lockup horizontal: `120 px` de ancho.
  - Lockup con tagline: `260 px` de ancho.

## 3. Usos correctos vs. prohibidos
- ✅ Mantener los tres puntos centrados dentro del espacio negativo.
- ✅ Conservar la dirección del degradado (mint `#20F5D2` arriba/izquierda → azul `#107CF4` abajo/derecha).
- ❌ No estirar, rotar ni distorsionar las proporciones del símbolo o del wordmark.
- ❌ No cambiar el orden ni el color de los bullets del tagline (`CONECTA • DESCUBRE • COLABORA`).
- ❌ No colocar el logo oscuro sobre fondos de bajo contraste.

## 4. Integración en Remotion / ReelsStudio
Copia el archivo deseado a `public/agora/` y cárgalo con:
```tsx
import { Img, staticFile } from "remotion";

<Img src={staticFile("agora/agora-master-dark.svg")} style={{ width: 420 }} />
```
