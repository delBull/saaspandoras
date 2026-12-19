/**
 * DEPRECATED — no usar.
 *
 * Este script escribía plaintext en `hermes_knowledge` y anclaba una versión
 * vieja del conocimiento de S'Narai (precios, fases, fideicomiso/CPs).
 *
 * Fuente única vigente: `packages/hermes-core/src/packs/snarai_knowledge_v1.1/*.md`
 * (v3 alineada al soul) y el pipeline sellado:
 *   bun --env-file=.vercel/.env.production.local run apps/dashboard/scripts/seed-snarai-from-pack.ts --apply
 */
console.error('DEPRECATED: usar seed-snarai-from-pack.ts --apply con el pack v3.');
process.exit(1);
