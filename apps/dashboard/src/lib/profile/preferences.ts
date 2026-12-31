import { z } from 'zod';

/**
 * Preferencias de perfil Agora, persistidas en `users.tags` con prefijo
 * propio (mismo mecanismo aditivo que `display_pref:`), sin migración de
 * schema ni segunda fuente de verdad.
 */
export const PROFILE_PREF_TAG_PREFIX = 'agora_profile_pref:';

export const profilePreferencesSchema = z
  .object({
    emailRecoveryEnabled: z.boolean(),
    usernamePrivate: z.boolean(),
    defaultCurrency: z.string().regex(/^[A-Z]{3}$/, 'Moneda ISO 4217 de 3 letras'),
    language: z.enum(['es', 'en']),
    marketingConsent: z.boolean(),
    analyticsConsent: z.boolean(),
  })
  .strict();

export const profilePreferencesPatchSchema = profilePreferencesSchema.partial().strict();

export type ProfilePreferences = z.infer<typeof profilePreferencesSchema>;
export type ProfilePreferencesPatch = z.infer<typeof profilePreferencesPatchSchema>;

export const DEFAULT_PROFILE_PREFERENCES: ProfilePreferences = {
  emailRecoveryEnabled: false,
  usernamePrivate: false,
  defaultCurrency: 'MXN',
  language: 'es',
  marketingConsent: false,
  analyticsConsent: false,
};

export function extractProfilePreferences(tags: unknown): ProfilePreferences {
  if (!Array.isArray(tags)) return DEFAULT_PROFILE_PREFERENCES;
  const rawTag = tags.find(
    (tag): tag is string => typeof tag === 'string' && tag.startsWith(PROFILE_PREF_TAG_PREFIX),
  );
  if (!rawTag) return DEFAULT_PROFILE_PREFERENCES;
  try {
    const parsed = profilePreferencesSchema.safeParse(
      JSON.parse(rawTag.slice(PROFILE_PREF_TAG_PREFIX.length)),
    );
    return parsed.success ? parsed.data : DEFAULT_PROFILE_PREFERENCES;
  } catch {
    return DEFAULT_PROFILE_PREFERENCES;
  }
}

export function mergeProfilePreferences(
  current: ProfilePreferences,
  patch: ProfilePreferencesPatch,
): ProfilePreferences {
  return profilePreferencesSchema.parse({ ...current, ...patch });
}

export function upsertProfilePreferencesTag(
  tags: unknown,
  preferences: ProfilePreferences,
): string[] {
  const base = Array.isArray(tags)
    ? tags.filter(
        (tag): tag is string =>
          typeof tag === 'string' && !tag.startsWith(PROFILE_PREF_TAG_PREFIX),
      )
    : [];
  return [...base, `${PROFILE_PREF_TAG_PREFIX}${JSON.stringify(preferences)}`];
}
