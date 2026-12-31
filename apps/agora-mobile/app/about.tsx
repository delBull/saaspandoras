import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/src/theme';

const SECTIONS = [
  {
    title: 'Agora — By Pandora’s',
    body:
      'Agora es el marketplace curado de aplicaciones, activos reales y servicios del ecosistema Pandora’s. Cada ficha pasa por revisión humana antes de publicarse; no mostramos métricas, usuarios ni tracción inventadas.',
  },
  {
    title: 'PBOX (token de utilidad)',
    body:
      'PBOX es una unidad de utilidad y participación dentro de la plataforma: se gana por actividad verificada (EARN) y sirve para acceder a beneficios y experiencias del ecosistema. No es una inversión, no promete rendimiento ni precio, no representa participación en beneficios y no tiene redención por dinero fiat ni conversión a liquidez.',
  },
  {
    title: 'Privacidad y consentimiento',
    body:
      'Si solicitas información a una ficha, tus datos se comparten únicamente con el equipo de ese proyecto para contactarte, según el consentimiento que otorgas al enviar el formulario. La analítica del marketplace es anónima (sin datos personales).',
  },
  {
    title: 'Recompensas y topes',
    body:
      'Las recompensas PBOX tienen topes diarios por wallet y por reclamo, y pueden pausarse si el presupuesto operativo no está disponible. Los reclamos se procesan en segundo plano y sólo se confirman cuando la transacción on-chain es exitosa.',
  },
];

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.card}>
          <Text style={styles.title}>{section.title}</Text>
          <Text style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  title: { color: colors.white, fontSize: 15, fontWeight: '700' },
  body: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
});
