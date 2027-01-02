import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  extractNotificationPreferences,
  mergeNotificationPreferences,
  normalizeNotificationPreferences,
  notificationPreferencesPatchSchema,
  upsertNotificationPreferencesTag,
  NOTIFICATION_PREF_TAG_PREFIX,
} from '../index';

describe('agora notification preferences', () => {
  it('defaults a todas las categorías activas', () => {
    expect(extractNotificationPreferences([])).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(extractNotificationPreferences(null)).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('extrae y fusiona un patch por categoría', () => {
    const prefs = mergeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES, {
      inApp: { marketplace: false },
      push: { governance: false },
    });
    expect(prefs.inApp.marketplace).toBe(false);
    expect(prefs.push.governance).toBe(false);
    expect(prefs.inApp.governance).toBe(true);
  });

  it('mantiene seguridad y legal siempre activas', () => {
    const prefs = normalizeNotificationPreferences({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      inApp: { ...DEFAULT_NOTIFICATION_PREFERENCES.inApp, security: false, legal: false },
      push: { ...DEFAULT_NOTIFICATION_PREFERENCES.push, security: false, legal: false },
    });
    expect(prefs.inApp.security).toBe(true);
    expect(prefs.inApp.legal).toBe(true);
    expect(prefs.push.security).toBe(true);
    expect(prefs.push.legal).toBe(true);
  });

  it('escribe el tag propio reemplazando el anterior y lo vuelve a leer', () => {
    const next = mergeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES, {
      inApp: { rewards: false },
    });
    const tags = upsertNotificationPreferencesTag(['otro:tag', `${NOTIFICATION_PREF_TAG_PREFIX}{bad`], next);
    expect(tags.filter((t) => t.startsWith(NOTIFICATION_PREF_TAG_PREFIX))).toHaveLength(1);
    expect(extractNotificationPreferences(tags).inApp.rewards).toBe(false);
    expect(tags).toContain('otro:tag');
  });

  it('rechaza patches con categorías inventadas', () => {
    expect(
      notificationPreferencesPatchSchema.safeParse({ inApp: { inventada: false } }).success,
    ).toBe(false);
  });
});
