# S'Narai — Guía práctica de material real

Guía para capturar el material mínimo que desbloquea contenido sin inventar
nada. El objetivo no es un comercial perfecto: es tener tomas reales,
fechadas y nombradas para las piezas que ya están en el calendario.

> Regla base: **si una toma no existe, no se sustituye con IA, con Google
> Earth/Maps ni con un banco de imágenes**. El render del desarrollador se
> marca como render cuando se use.

## 1. Qué necesitamos primero (P0)

Estas tomas desbloquean `C1 «Qué hay alrededor»` y los primeros reels.

| # | Toma | Formato | Cantidad mínima | Para qué |
|---|------|---------|-----------------|----------|
| T1 | Playa cercana: amanecer y atardecer | 4:5 y 9:16 | 3 fotos + 1 video de 10 s por luz | portada C1, slides 2 y 5, fondo de historias |
| T2 | Calle del pueblo, mercado, banquetas y letreros | 4:5 y 9:16 | 4 fotos + 1 video de 10 s | slide 3 de C1, reels de entorno |
| T3 | Acceso y camino al proyecto (desde la calle o avenida) | 4:5 y 16:9 | 2 fotos + 1 video de 10–15 s | «cómo llegar», transiciones |
| T4 | Dron cenital del terreno, 3 alturas (baja, media, alta) | 16:9 (video) | 3 clips de 15 s + 3 fotos | base de pines de C1, portada |
| T5 | Fachada y avance de obra real (sólo si hay acceso y autorización) | 4:5 y 16:9 | 4 fotos + 1 video de 10 s | prueba de avance; nunca sustituir con render |
| T6 | Texturas: muros de piedra, vegetación, arena, agua, cielo limpio | 4:5 | 6 fotos | fondos y «respiro» |
| T7 | Rooftop, amenidades o interiores reales (sólo si existen y hay acceso) | 4:5 y 16:9 | 4 fotos + 1 video de 10 s | reels de operación/amenidades |

### Qué no se toma todavía

- Tomas con personas identificables sin consentimiento firmado.
- Placas de autos, casas de terceros reconocibles o interiores de vecinos.
- Capturas de Google Earth/Maps o renders presentados como fotografía real.
- Tomas aéreas sin permiso del propietario ni revisión de restricciones locales.

## 2. Cómo tomarlo con teléfono

1. **Limpia la lente** antes de empezar y desactiva filtros, HDR y modo retrato.
2. **Graba en 4K a 30 fps** si tu teléfono lo permite. Así puedes recortar a
   9:16, 4:5 o 16:9 sin perder calidad.
3. **No uses zoom digital**: acércate o cambia de lente. El zoom digital
   arruina la textura de la imagen.
4. **Estabiliza**: trípode, monopié o apoya el teléfono en una superficie.
   Si es a mano, codos pegados al cuerpo y respira antes de grabar.
5. **Graba clips de 10–15 s** por toma, con 2 s de silencio al inicio y al
   final. No hace falta hablar: el audio de estas piezas es ambiente o música
   de Instagram.
6. **Deja aire para texto**: en vertical, evita poner el sujeto en el centro
   absoluto; en historias, deja libres los tercios superior e inferior.
7. **Misma hora del día** para una misma serie (por ejemplo, todas las tomas
   de calle a media mañana). La consistencia importa más que el equipo.
8. **Sin música en el archivo**: la música se elige dentro de Instagram al
   publicar. Si grabas audio ambiente, que sea limpio y sin viento.
9. **Tres intentos por toma**: uno fijo, uno con movimiento lento y uno
   alternativo. Luego eliges con calma.

### Dron (si hay dron y permiso)

- Vuela en zona permitida y con autorización del propietario. No sobrevueles
  personas, autos en movimiento ni propiedades de terceros.
- Tres alturas: baja (contexto de calle), media (edificio/terreno) y alta
  (entorno y costa). Movimientos lentos; evita giros bruscos.
- Graba 16:9 en 4K; si puedes, haz también una pasada vertical o ten margen
  para recortar a 9:16.
- Si no hay dron, C1 se produce sin pines aéreos. No se usa una captura de
  satélite como sustituto.

## 3. Distancias: cómo medirlas sin inventar

Sólo se publica una distancia si está medida. Para cada trayecto anota:

| Trayecto | Cómo medir | Qué registrar |
|---|---|---|
| Playa más cercana | Caminando desde el acceso del proyecto | tiempo en minutos, distancia aproximada, hora y fecha |
| Centro de Bucerías | Caminando o en auto | minutos, ruta, hora y fecha |
| Aeropuerto Puerto Vallarta (PVR) | Auto o ruta medida | minutos y km, hora de salida, fecha |
| Sayulita / Punta de Mita | Auto | minutos y km, ruta, fecha |

Puedes usar el cronómetro y el mapa del teléfono, pero **no publiques una
captura de mapa como si fuera foto del proyecto**. Guarda la medición en el
`MANIFEST.md`. Si un trayecto no se midió, queda `—`.

## 4. Formatos y encuadre

| Uso | Proporción | Resolución recomendada |
|---|---|---|
| Reel / historia IG | 9:16 vertical | 1080 × 1920 |
| Carrusel / feed | 4:5 vertical | 1080 × 1350 |
| Cuadrado | 1:1 | 1080 × 1080 |
| Deck / web / dron | 16:9 horizontal | 1920 × 1080 |

## 5. Dónde y cómo entregar

```text
~/Documents/Company/Crypto/Pandoras/Media/snarai-material/
  crudo/         todo lo grabado, sin recortar
  seleccion/     lo elegido para publicar
  MANIFEST.md    una línea por archivo con qué es y dónde se usó
```

Nombres sin acentos, sin espacios y en minúsculas:

```text
AAAA-MM-DD_lugar_toma_formato.ext
2026-12-21_playa-bucerias_amanecer_4x5.jpg
2026-12-21_calle-bucerias_banqueta_9x16.mp4
2026-12-22_dron-terreno_cenital-media_16x9.mp4
```

En `MANIFEST.md` escribe una línea por archivo:

```text
2026-12-21_playa-bucerias_amanecer_4x5.jpg | foto real | playa a 6 min a pie | usada en C1 slide 2 | sin personas identificables
```

## 6. Audio y aprobación

- La música de Instagram **no se puede aplicar por API**: se elige en la app
  al publicar. Cada pieza debe quedar con `ig_audio` asignado y confirmado
  (`ig_audio_confirmed_at`) antes de considerarse cerrada.
- Si usas música propia o de banco, guarda la licencia en el manifiesto.
- Ninguna pieza se publica sin aprobación humana. Las propuestas se aprueban
  en `/growth-os/organizations/snarai/approvals`.

## 7. Checklist de entrega

- [ ] T1–T6 capturadas (o dicho explícitamente cuáles faltan).
- [ ] Archivos en `crudo/` y selección en `seleccion/`.
- [ ] Nombres con la convención `AAAA-MM-DD_lugar_toma_formato.ext`.
- [ ] `MANIFEST.md` con una línea por archivo y uso previsto.
- [ ] Distancias medidas y registradas, o marcadas `—`.
- [ ] Sin personas/placas/casas reconocibles sin consentimiento.
- [ ] Audio confirmado por pieza cuando se publique.

La checklist para marcar cada toma está en `docs/snarai-material-shotlist.csv`.
