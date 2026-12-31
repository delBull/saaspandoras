import { useCallback } from 'react';
import { useProfile } from '@/src/profile/ProfileContext';

export type AppLanguage = 'es' | 'en';

/**
 * Traducción ligera ES/EN para toda la app. `t('texto ES', 'text EN')`
 * devuelve el idioma elegido por el usuario en Perfil (preferencia local +
 * sincronizada con Core).
 */
export function useI18n() {
  const { preferences } = useProfile();
  const language: AppLanguage = preferences.language === 'en' ? 'en' : 'es';
  const isEnglish = language === 'en';
  const t = useCallback(
    (es: string, en: string) => (language === 'en' ? en : es),
    [language],
  );
  return { language, isEnglish, t };
}
