# Pandora's · Registro de A/B testing

Documento vivo para acumular aprendizajes de cada experimento A/B (qué funcionó,
por qué y cómo se aplica al contenido programado y nuevo). Los tests no son
diarios: se hacen de forma ocasional, cuando hay volumen suficiente para leer
una señal y siempre cambiando una variable por vez.

---

## Reglas de operación

1. **No reemplazar al ganador** por defecto: al cerrar el test, el ganador conserva
   la distribución; una variante perdedora sólo se reelabora para futuras piezas.
2. **Una variable por test**: si se cambia media y caption a la vez, el resultado
   no permite atribuir la causa. Próximos tests: mismo video con distinto caption,
   o mismo caption con distinto primer plano/portada.
3. **Cadencia ocasional, no diaria**: un par A/B por ciclo o cuando exista una
   pieza con hipótesis clara; nunca todos los días.
4. **Ventana y muestra**: esperar al menos 72 h o un mínimo de impresiones/views
   que permita comparar; con muestras muy chicas (p. ej. 30 views) el resultado es
   direccional y no concluyente.
5. **Cada avance se documenta aquí** antes de escalarlo a la cola principal o a
   piezas nuevas: hipótesis, variantes, métrica, resultado, lectura y acción.
6. **Métricas mínimas**: views/retención (3 s y caída), watch time, engagement
   (reacciones/comentarios/compartidos) y clics/leads con UTM. Sin clics no hay
   conversión atribuible.

---

## 2026-12-23 · R01 · Hook B (autoempleo) vs C (caos)

- **Plataforma:** Facebook (Meta Business Suite A/B testing).
- **Nombre del test:** `Pandora's · R01 · Hook B (autoempleo) vs C (caos)`.
- **Estado:** Completed · terminado 24/12/26, 3:47 PM.
- **Métrica clave:** Views. **Variables:** Media y Caption (ambas a la vez → confound).
- **Piezas:** `m1-b-autoempleo` vs `m1-c-caos` (Reels de ~24.5 s vs ~21.5 s).

| Variante | Copy (primer línea) | Views 24 h | Retención | Watch time prom. | Engagement |
|---|---|---:|---|---|---:|
| **Post A / Hook B (ganador)** | “Si tu negocio se apaga cuando apagas el teléfono, no tienes empresa: tienes autoempleo…” | **20** | Mejor | 0:03 | 0 |
| Post B / Hook C | “No te falta equipo: te falta un solo lugar donde vivir los datos. Pandora's u…” | **10** | Menor | 0:03 | 0 |

- **Diferencia:** +100% (2×) views para el Hook B de autoempleo.
- **Caída de retención:** en ambos la caída promedio ocurre **después de 0:08**;
  el watch time promedio es **0:03**.
- **Engagement:** 0 reacciones, 0 comentarios, 0 compartidos y 0 link clicks en ambos.
- **Muestra:** 30 views totales en 24 h → señal direccional, no significativa.

### Qué funcionó y por qué (medido vs inferencia)

**Medido:**
- El copy de autoempleo/dependencia del teléfono obtuvo el doble de views y mejor
  retención que el copy de “caos/equipo/datos”.
- Ambos pierden audiencia después del segundo 8 y promedian 3 s de watch time.
- Ninguno generó engagement ni clics.

**Inferencia (hipótesis a validar):**
- **Hook B** nombra un dolor personal e inmediato (“si tu negocio se apaga cuando
  apagas el teléfono”) y una identidad incómoda (“tienes autoempleo”). Es una
  verdad reconocible sin jerga, lo que facilita el scroll-stop.
- **Hook C** (“no te falta equipo: te falta un lugar donde vivir los datos”) es
  más abstracto: exige procesar una metáfora y no nombra una consecuencia
  personal concreta en la primera línea.
- El test cambió **media y caption** a la vez, por lo que no se puede afirmar si
  el lift vino del copy, del video o de su duración (24.5 s vs 21.5 s).

### Acciones ejecutadas (2026-12-24)

1. **No se reemplazó al ganador** en Meta; los reels publicados por el test siguen
   intactos:
   - Ganador Hook B: `https://www.facebook.com/reel/1682991503325879`
   - Perdedor Hook C: `https://www.facebook.com/reel/1789371875853594` (público, sin distribución adicional)
2. **Borradores duplicados eliminados de Meta:** se descartaron los dos borradores
   originales (`1219833103953514` y `1483571830014209`) que quedaban en Drafts;
   ambos devolvieron `DELETE 200 success:true`. `facebook_posts` de Pandora's quedó
   con **0 drafts** y las filas `FB-EXP-R01-B`/`FB-EXP-R01-C` actualizadas a
   `published` con los IDs publicados del test.
3. **Perdedor mejorado para la pieza programada M1C** (IG 25 ene 2027 y FB 26 ene 2027):
   se aplicó el patrón que funcionó (dependencia del teléfono + claridad) al
   concepto de datos/equipo:
   - Antes: “No te falta equipo: te falta un solo lugar donde vivir los datos.”
   - Ahora: “Si tu negocio depende del teléfono que traes en la mano, no te falta
     equipo: te falta un lugar donde vivir los datos.”
   - Actualizado en `content_publications` (`M1C`) y `facebook_posts` (`FB-M1C`),
     manteniendo UTM, link, fecha y aprobación. `M1B` (ganador) queda sin cambios.
4. **Borradores revisados:** quedan 0 drafts de Meta en Pandora's. Los 80 `DRAFT`
   de `content_calendar_items` de S'Narai son calendario editorial de otro tenant
   y no se tocaron.

### Próximo test sugerido

- **Aislar una sola variable:** mantener el video del ganador (Hook B) y probar
  sólo dos captions (dolor de autoempleo vs. mecanismo “Hermes propone / persona
  autoriza”); o mantener el caption ganador y probar sólo portada/primeros 3 s.
- **Mejorar retención 0–8 s:** prueba concreta/demostración visual antes del
  segundo 3, una sola idea y cierre con CTA medible (link UTM o keyword).
- **Volumen mínimo:** no cerrar conclusiones con <100–200 views por variante o
  <72 h; repetir sólo si la señal se mantiene.
- **Siguiente par candidato:** cuando toque el ciclo de contenido (no diario),
  probar M1B (autoempleo, ganador) contra una variante M1C reescrita con el hook
  híbrido ya aplicado, manteniendo el mismo video para aislar caption.
