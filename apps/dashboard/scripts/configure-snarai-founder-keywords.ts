/**
 * Configura la palabra clave y el material de la campaña «Etapa Fundadora» en
 * `projects.extra_config.community` de S'Narai.
 *
 * Idempotente: agrega D9, las keywords FUNDADOR/ETAPA/PARTIDA y sus plantillas
 * de DM sin tocar los entregables ni las plantillas existentes.
 *
 * Uso:
 *   bun --env-file=../../.vercel/.env.production.local run scripts/configure-snarai-founder-keywords.ts
 *   bun --env-file=../../.vercel/.env.production.local run scripts/configure-snarai-founder-keywords.ts --apply
 */
import postgres from 'postgres';

const apply = process.argv.includes('--apply');
const url =
  process.env.CONTENT_DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL;
if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');

const sql = postgres(url, { ssl: 'require', max: 1, idle_timeout: 10 });

const LANDING_URL = 'https://snarai.aztecaz.xyz/fundador';
const KEYWORDS = ['FUNDADOR', 'ETAPA', 'PARTIDA'];
const TEMPLATE = `Etapa fundadora de {{project}}: el punto de partida antes de que inicie la obra.

Aquí puedes revisar qué es, por qué existe y qué puedes revisar hoy:
{{deliverableUrl}}

Sin promesas de resultado: lo que está escrito, se revisa con el equipo.

o si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}

y si quieres entrar a la comunidad: https://discord.gg/mAhnd7pXZW`;

const D9 = {
  title: 'Etapa Fundadora — El punto de partida',
  slug: 'fundador',
  url: LANDING_URL,
  keyword: 'FUNDADOR',
  summary:
    'La etapa inicial de S\'Narai: la obra aún no inicia, por qué existe la etapa fundadora, qué puedes revisar hoy y por qué no es permanente.',
};

async function main() {
  const rows = await sql<Array<{ id: number; slug: string; extra_config: Record<string, unknown> | null }>>`
    select id, slug, extra_config
    from projects
    where slug = 'snarai' and is_deleted = false
    limit 1
  `;
  const project = rows[0];
  if (!project) throw new Error("Proyecto snarai no encontrado");
  const rawExtra = project.extra_config;
  const parsedExtra = typeof rawExtra === 'string' ? JSON.parse(rawExtra) : rawExtra;
  const extra = (parsedExtra && typeof parsedExtra === 'object' ? parsedExtra : {}) as Record<string, any>;
  const community = (extra.community && typeof extra.community === 'object' ? extra.community : {}) as Record<string, any>;
  const deliverables = { ...(community.deliverables || {}) };
  const keywords = { ...(community.keywords || {}) };
  const templatesByKeyword = { ...(community.dmTemplatesByKeyword || {}) };
  const templatesByDeliverable = { ...(community.dmTemplatesByDeliverable || {}) };

  deliverables.D9 = { ...(deliverables.D9 || {}), ...D9 };
  for (const kw of KEYWORDS) {
    keywords[kw] = 'D9';
    if (!templatesByKeyword[kw]) {
      templatesByKeyword[kw] = { cta: 'none', text: TEMPLATE };
    }
  }
  if (!templatesByDeliverable.D9) {
    templatesByDeliverable.D9 = { cta: 'none', text: TEMPLATE };
  }

  const next = {
    ...extra,
    community: {
      ...community,
      deliverables,
      keywords,
      dmTemplatesByKeyword: templatesByKeyword,
      dmTemplatesByDeliverable: templatesByDeliverable,
    },
  };

  console.log(`S'Narai project id=${project.id}`);
  console.log('D9:', JSON.stringify(deliverables.D9));
  console.log('keywords nuevas/actualizadas:', KEYWORDS.map((k) => `${k}→${keywords[k]}`).join(', '));
  console.log('plantillas por keyword:', KEYWORDS.join(', '), '· plantilla D9:', Boolean(templatesByDeliverable.D9));

  if (!apply) {
    console.log('\nDRY-RUN: no se escribió nada. Usa --apply para aplicar.');
    return;
  }

  await sql`
    update projects
    set extra_config = ${sql.json(next)}
    where id = ${project.id}
  `;
  console.log('\nAplicado en projects.extra_config.community.');
}

main()
  .catch((err) => {
    console.error('Error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end({ timeout: 5 });
  });
