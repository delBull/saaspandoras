import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useI18n } from '@/src/i18n';
import { colors, radius, createThemedStyles, useTheme } from '@/src/theme';

const SECTIONS = [
  {
    titleEs: 'Agora — By Pandora’s',
    titleEn: 'Agora — By Pandora’s',
    bodyEs:
      'Agora es el marketplace curado de aplicaciones, activos reales y servicios del ecosistema Pandora’s. Cada ficha pasa por revisión humana antes de publicarse; no mostramos métricas, usuarios ni tracción inventadas.',
    bodyEn:
      'Agora is the curated marketplace for apps, real-world assets and services in the Pandora’s ecosystem. Every listing goes through human review before publishing; we never show invented metrics, users or traction.',
  },
  {
    titleEs: 'PBOX (token de utilidad)',
    titleEn: 'PBOX (utility token)',
    bodyEs:
      'PBOX es una unidad de utilidad y participación dentro de la plataforma: se gana por actividad verificada (EARN) y sirve para acceder a beneficios y experiencias del ecosistema. No es una inversión, no promete rendimiento ni precio, no representa participación en beneficios y no tiene redención por dinero fiat ni conversión a liquidez.',
    bodyEn:
      'PBOX is a utility and participation unit within the platform: it is earned through verified activity (EARN) and provides access to ecosystem benefits and experiences. It is not an investment, does not promise returns or price, does not represent profit sharing and has no fiat redemption or liquidity conversion.',
  },
  {
    titleEs: 'Privacidad y consentimiento',
    titleEn: 'Privacy and consent',
    bodyEs:
      'Si solicitas información a una ficha, tus datos se comparten únicamente con el equipo de ese proyecto para contactarte, según el consentimiento que otorgas al enviar el formulario. La analítica del marketplace es anónima (sin datos personales).',
    bodyEn:
      'If you request information from a listing, your data is shared only with that project’s team to contact you, under the consent you give when submitting the form. Marketplace analytics are anonymous (no personal data).',
  },
  {
    titleEs: 'Recompensas y topes',
    titleEn: 'Rewards and caps',
    bodyEs:
      'Las recompensas PBOX tienen topes diarios por wallet y por reclamo, y pueden pausarse si el presupuesto operativo no está disponible. Los reclamos se procesan en segundo plano y sólo se confirman cuando la transacción on-chain es exitosa.',
    bodyEn:
      'PBOX rewards have daily caps per wallet and per claim, and may be paused if the operating budget is unavailable. Claims are processed in the background and only confirmed when the on-chain transaction succeeds.',
  },
];

export default function AboutScreen() {
  useTheme();
  const { t } = useI18n();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('Acerca de Agora', 'About Agora'), headerBackTitle: t('Atrás', 'Back') }} />
      {SECTIONS.map((section) => (
        <View key={section.titleEs} style={styles.card}>
          <Text style={styles.title}>{t(section.titleEs, section.titleEn)}</Text>
          <Text style={styles.body}>{t(section.bodyEs, section.bodyEn)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 8,
  },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  body: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
}));
