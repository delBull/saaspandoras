# Piloto manual Trial Reel (Instagram) — 2026-12-22

Estado: `SPECIFICATION ONLY` + ejecución manual. No automatizable con la Content Publishing API actual del proyecto (`publisher.ts` publica REELS/STORIES/CAROUSEL normales; no expone `trial` ni borradores).

## Hipótesis

Un Reel de prueba mostrado primero a no seguidores puede dar más alcance inicial que el mismo Reel publicado sólo a seguidores. No se promete “2x”; se mide.

## Diseño del piloto

1. Elegir una pieza R01–R04 y preparar **dos variantes diferenciadas**:
   - Variante A: hook/portada/caption original.
   - Variante B: otro hook visual o portada, mismo tema y landing; no duplicar idéntico.
2. En la app de Instagram (cuenta profesional):
   - guardar una como borrador;
   - duplicar el borrador;
   - publicar una como **Reel de prueba**;
   - publicar la otra como Reel normal en la fecha/hora prevista.
3. No usar esto para evadir límites ni para publicar claims no aprobados; ambas variantes pasan por Claim Contract y aprobación humana.

## Medición (no inventar)

Registrar por variante:
- alcance total y % de no seguidores (si la app lo muestra);
- retención / skip rate;
- interacciones y clics al perfil/enlace;
- conversión a lead/landing si aplica.

Ventana: 72 h. Comparar A vs B con la misma ventana y pieza base. Si no hay datos de no seguidores, reportar `UNAVAILABLE`; no estimar.

## Resultado esperado

- Si A/B muestra ventaja consistente, convertir el patrón en una regla de producción.
- Si no, mantener publicación normal y no duplicar el mismo Reel.
