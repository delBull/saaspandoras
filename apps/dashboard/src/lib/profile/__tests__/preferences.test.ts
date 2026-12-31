import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROFILE_PREFERENCES,
  PROFILE_PREF_TAG_PREFIX,
  extractProfilePreferences,
  mergeProfilePreferences,
  profilePreferencesPatchSchema,
  upsertProfilePreferencesTag,
} from '../preferences';

describe('profile preferences', () => {
  it('returns defaults when tags are missing or invalid', () => {
    expect(extractProfilePreferences(undefined)).toEqual(DEFAULT_PROFILE_PREFERENCES);
    expect(extractProfilePreferences(['display_pref:{}'])).toEqual(DEFAULT_PROFILE_PREFERENCES);
    expect(extractProfilePreferences([`${PROFILE_PREF_TAG_PREFIX}{bad`])).toEqual(
      DEFAULT_PROFILE_PREFERENCES,
    );
  });

  it('rejects fields outside the allowlist (strict)', () => {
    expect(profilePreferencesPatchSchema.safeParse({ role: 'admin' }).success).toBe(false);
    expect(
      profilePreferencesPatchSchema.safeParse({ defaultCurrency: 'dollars' }).success,
    ).toBe(false);
  });

  it('merges patches and preserves unrelated tags', () => {
    const merged = mergeProfilePreferences(DEFAULT_PROFILE_PREFERENCES, {
      language: 'en',
      defaultCurrency: 'USD',
    });
    const tags = upsertProfilePreferencesTag(
      ['display_pref:{"scale":"115"}', `${PROFILE_PREF_TAG_PREFIX}{"old":true}`],
      merged,
    );
    expect(tags[0]).toBe('display_pref:{"scale":"115"}');
    expect(tags).toHaveLength(2);
    expect(extractProfilePreferences(tags)).toEqual({
      ...DEFAULT_PROFILE_PREFERENCES,
      language: 'en',
      defaultCurrency: 'USD',
    });
  });
});
