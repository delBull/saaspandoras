-- Amplía las fuentes permitidas en email_consents para las landings verticales
-- (Hermes, Growth, RWA) y los prefijos de Telegram/WhatsApp que ya usa el bot.
-- Aplicado en producción el 2026-12-16.

begin;

alter table email_consents drop constraint if exists email_consents_source_check;

alter table email_consents
  add constraint email_consents_source_check check (
    source = any (array[
      'instagram_dm',
      'web',
      'manual',
      'portal',
      'telegram',
      'whatsapp',
      'landing_hermes',
      'landing_growth',
      'landing_rwa'
    ])
    or source like 'telegram:%'
    or source like 'whatsapp:%'
  );

commit;
