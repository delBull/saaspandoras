import { z } from 'zod';

/**
 * Brief de copy basado en los 5 niveles de conciencia de Eugene Schwartz.
 *
 * Se guarda en `content_calendar_items.publish_config.copy_brief` (JSONB) y
 * viaja con la pieza hacia las colas de publicación. No crea tablas nuevas ni
 * sustituye el calendario editorial.
 */

export const AWARENESS_LEVELS = [1, 2, 3, 4, 5] as const;
export type AwarenessLevel = (typeof AWARENESS_LEVELS)[number];

export type CopyTemperature = 'cold' | 'warm' | 'hot';
export type CopyMetric = 'hook_rate' | 'ctr' | 'conversion';

export const AWARENESS_META: Record<
  AwarenessLevel,
  { label: string; temperature: CopyTemperature; metric: CopyMetric; guidance: string }
> = {
  1: {
    label: 'No ve el problema',
    temperature: 'cold',
    metric: 'hook_rate',
    guidance: 'Mostrar el problema mejor de lo que la persona sabría contarlo. Sin oferta directa.',
  },
  2: {
    label: 'Siente el problema',
    temperature: 'cold',
    metric: 'hook_rate',
    guidance: 'Nombrar la tensión concreta y abrir una nueva forma de verla. Sin descontar.',
  },
  3: {
    label: 'Busca solución',
    temperature: 'warm',
    metric: 'ctr',
    guidance: 'Explicar el mecanismo y por qué este enfoque existe. Una sola prueba.',
  },
  4: {
    label: 'Te compara',
    temperature: 'warm',
    metric: 'ctr',
    guidance: 'Dar evidencia, proceso, límites y diferencia verificable. Sin atacar competidores.',
  },
  5: {
    label: 'Listo para comprar',
    temperature: 'hot',
    metric: 'conversion',
    guidance: 'Oferta clara, menos pasos y CTA único a landing. Sin promesas no verificadas.',
  },
};

export const copyBriefSchema = z.object({
  awarenessLevel: z.number().int().min(1).max(5),
  temperature: z.enum(['cold', 'warm', 'hot']),
  audience: z.string().min(3).max(240),
  thesis: z.string().min(5).max(300),
  hook: z.string().min(5).max(240),
  proof: z.string().min(3).max(300),
  objection: z.string().max(240).optional(),
  cta: z.string().min(3).max(160),
  landing: z.string().min(1).max(500),
  metric: z.enum(['hook_rate', 'ctr', 'conversion']),
  nextStep: z.string().min(3).max(240),
});

export type CopyBrief = z.infer<typeof copyBriefSchema>;

export function metricForAwareness(level: AwarenessLevel): CopyMetric {
  return AWARENESS_META[level].metric;
}

export function temperatureForAwareness(level: AwarenessLevel): CopyTemperature {
  return AWARENESS_META[level].temperature;
}

export function parseCopyBrief(input: unknown): { ok: true; value: CopyBrief } | { ok: false; errors: string[] } {
  const parsed = copyBriefSchema.safeParse(input);
  if (parsed.success) return { ok: true, value: parsed.data };
  return {
    ok: false,
    errors: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'brief'}: ${issue.message}`),
  };
}

/** Completa el brief mínimo esperado por nivel sin inventar claim ni prueba. */
export function copyBriefTemplate(input: {
  awarenessLevel: AwarenessLevel;
  audience: string;
  thesis: string;
  hook: string;
  proof: string;
  cta: string;
  landing: string;
  objection?: string;
  nextStep?: string;
}): CopyBrief {
  const meta = AWARENESS_META[input.awarenessLevel];
  return {
    ...input,
    temperature: meta.temperature,
    metric: meta.metric,
    nextStep:
      input.nextStep ??
      (input.awarenessLevel < 5
        ? 'Retargeting: llevar a la siguiente etapa de conciencia.'
        : 'Cerrar en landing con el menor número de pasos.'),
  };
}
