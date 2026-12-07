# Pendientes de material (consolidado)

Estado al 7 dic 2026. Todo lo que depende de una persona o de un archivo que no
tenemos, junto con su bloqueo.

---

## 1. Lo que bloquea contenido publicado

| # | Qué falta | Bloquea | Dueño | Notas |
|---|---|---|---|---|
| M1 | Fotos reales: playa, calle, texturas, acceso | **C1 «Qué hay alrededor»** | Marco | sin ellas C1 no existe |
| M2 | Toma de dron del terreno (3 alturas) | pines de C1 | Marco | sin dron, C1 se hace sin pines |
| M3 | Distancias medidas: playa, centro, aeropuerto, Sayulita | slide 6 de C1 | Marco | no se escribe un minuto sin medirlo |
| M4 | Música de IG por pieza | viralidad | Marco | **no automatizable**: se asigna en la app |
| M5 | Audio confirmado por pieza en el portal | cierre del ciclo | Marco | campo `ig_audio_confirmed_at` |

## 2. Lo que bloquea plataformas nuevas

| # | Qué falta | Bloquea |
|---|---|---|
| D1 | Servidor de Discord creado y canales | fase 1 de Discord |
| D2 | `DISCORD_BOT_TOKEN`, `GUILD_ID`, roles | bot en producción |
| D3 | Reglas y tono de moderación aprobados | apertura del servidor |
| W1 | Registro de titulares en base | credencial de titular |
| W2 | Contrato de credencial soulbound | fase 2 de web3 |
| W3 | Decisión: comunidad de Pandora's o por proyecto | arquitectura |

## 3. Lo que bloquea medición completa

| # | Qué falta | Bloquea |
|---|---|---|
| S1 | Confirmar cuál Neon es la canónica | historial de métricas |
| S2 | 24 h de vida de la primera pieza | primera fila en `content_metrics` |
| S3 | Decisión sobre audio obligatorio antes de publicar | gate en el publicador |

## 4. Lo que ya no falta

Para que no se pida dos veces:

```
✅ identidad visual y kit
✅ 55 piezas de IG programadas
✅ 20 piezas de X programadas
✅ tarjetas de X (8)
✅ publicación en nube de IG y X
✅ métricas con ventanas 24/72/168
✅ aprobación desde el portal
✅ X conectado con media.write
✅ legales v2 con sección de redes
```

## 5. Cómo se entrega el material

```text
~/Documents/Company/Crypto/Pandoras/Media/snarai-material/
  crudo/         todo lo grabado
  seleccion/     lo elegido
  MANIFEST.md    una línea por archivo

Nombre: AAAA-MM-DD_lugar_toma_formato.ext
Ejemplo: 2026-12-18_playa-bucerias_amanecer_4x5.jpg
```

Sin acentos, sin espacios, sin mayúsculas. Con eso se empareja cada archivo con
su slide sin adivinar.

## 6. Reglas del material

- Sin personas identificables sin consentimiento.
- Sin placas ni casas de terceros reconocibles.
- Sin filtros, HDR apagado, misma hora del día cuando se pueda.
- Nada de capturas de Google Earth ni Maps: no son publicables.
- Los renders del desarrollador se marcan como render.
