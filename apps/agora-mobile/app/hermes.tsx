import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { sendHermesMessage } from '@/src/api/hermes';
import { AgoraWordmark } from '@/src/components/AgoraWordmark';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

const SUGGESTIONS = [
  { es: '¿Qué es S\'Narai?', en: 'What is S\'Narai?' },
  { es: '¿Cómo participo en una oferta?', en: 'How do I join an offer?' },
  { es: '¿Qué es PBOX y cómo lo reclamo?', en: 'What is PBOX and how do I claim it?' },
  { es: '¿Qué DAOs hay disponibles?', en: 'Which DAOs are available?' },
  { es: '¿Cómo publico mi app o proyecto?', en: 'How do I publish my app or project?' },
];

export default function HermesScreen() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const auth = useAgoraAuth();
  const { t } = useI18n();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setError(null);
    setInput('');
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    scrollToEnd();
    setSending(true);
    try {
      const res = await sendHermesMessage({ message: clean, conversationId });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply || t('Hermes no devolvió una respuesta.', 'Hermes returned no answer.'),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Hermes no está disponible.', 'Hermes is not available.'));
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : t('Hermes no está disponible.', 'Hermes is not available.'),
          error: true,
        },
      ]);
    } finally {
      setSending(false);
      scrollToEnd();
    }
  }

  if (auth.status !== 'authenticated') {
    return (
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) + 6 }]}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.back}>← {t('Volver', 'Back')}</Text>
          </Pressable>
          <Text style={styles.topTitle}>HERMES</Text>
          <View style={{ width: 54 }} />
        </View>
        <View style={styles.gate}>
          <Text style={styles.gateTitle}>{t('HABLA CON HERMES', 'TALK TO HERMES')}</Text>
          <Text style={styles.gateText}>
            {t(
              'Inicia sesión para preguntarle sobre tenants, ofertas, DAOs y PBOX. Hermes sólo lee información pública curada y nunca ejecuta pagos ni acciones sin tu confirmación.',
              'Sign in to ask about tenants, offers, DAOs and PBOX. Hermes only reads curated public information and never executes payments or actions without your confirmation.',
            )}
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/wallet')}>
            <Text style={styles.primaryButtonText}>{t('INICIAR SESIÓN', 'SIGN IN')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>← {t('Volver', 'Back')}</Text>
        </Pressable>
        <Text style={styles.topTitle}>HERMES</Text>
        <View style={{ width: 54 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.chat}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <View style={styles.welcomeCard}>
            <AgoraWordmark size={26} color={colors.accent} />
            <Text style={styles.welcomeTitle}>HERMES</Text>
            <Text style={styles.welcomeText}>
              {t(
                'Pregúntame sobre el catálogo, ofertas, gobernanza o PBOX. No ejecuto acciones ni pagos: si algo requiere confirmación, te digo cómo hacerlo en la app.',
                'Ask me about the catalog, offers, governance or PBOX. I do not execute actions or payments: if something needs confirmation, I tell you how to do it in the app.',
              )}
            </Text>
          </View>
        ) : null}

        <View style={styles.suggestions}>
          {SUGGESTIONS.map((s) => {
            const label = t(s.es, s.en);
            return (
              <Pressable
                key={s.es}
                style={styles.suggestionChip}
                onPress={() => void ask(label)}
                disabled={sending}
              >
                <Text style={styles.suggestionText}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.role === 'user'
                ? styles.bubbleUser
                : m.error
                  ? styles.bubbleError
                  : styles.bubbleAssistant,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                m.role === 'user' && styles.bubbleTextUser,
                m.error && styles.bubbleTextError,
              ]}
            >
              {m.text}
            </Text>
          </View>
        ))}
        {sending ? (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={colors.emerald} />
            <Text style={styles.mutedText}>{t('Hermes está pensando…', 'Hermes is thinking…')}</Text>
          </View>
        ) : null}
      </ScrollView>

      {error ? (
        <View style={styles.errorStrip}>
          <Text style={styles.errorStripText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('Pregúntale a Hermes...', 'Ask Hermes...')}
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
          editable={!sending}
          multiline
          maxLength={1500}
        />
        <Pressable
          style={[styles.sendButton, (!input.trim() || sending) && styles.disabled]}
          onPress={() => void ask(input)}
          disabled={!input.trim() || sending}
        >
          <Text style={styles.sendButtonText}>{t('ENVIAR', 'SEND')}</Text>
        </Pressable>
      </View>
      <Text style={styles.disclaimer}>
        {t(
          'Hermes es un asistente de IA y puede equivocarse. No es asesoría financiera ni legal.',
          'Hermes is an AI assistant and may make mistakes. It is not financial or legal advice.',
        )}
      </Text>
    </KeyboardAvoidingView>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  back: { color: colors.textMuted, fontSize: 11, fontWeight: '800', width: 64 },
  topTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  gate: { flex: 1, justifyContent: 'center', padding: 24, gap: 13 },
  gateTitle: {
    ...typography.display,
    fontSize: 30,
    lineHeight: 31,
  },
  gateText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  primaryButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: { ...typography.pillButton, fontSize: 10 },
  chat: { flex: 1 },
  chatContent: { paddingHorizontal: 20, paddingBottom: 16, gap: 11 },
  welcomeCard: {
    borderRadius: radius.card,
    backgroundColor: colors.inkBg,
    padding: 22,
    gap: 8,
    ...shadow.card,
  },
  welcomeTitle: {
    color: colors.onDark,
    fontSize: 20,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.4,
    textTransform: 'uppercase',
  },
  welcomeText: { color: '#A1A1AA', fontSize: 12.5, lineHeight: 19 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  suggestionChip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  suggestionText: { color: colors.textMuted, fontSize: 10.5, fontWeight: '700' },
  bubble: { maxWidth: '88%', borderRadius: 22, padding: 14 },
  bubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: colors.inkBg,
  },
  bubbleAssistant: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  bubbleError: {
    alignSelf: 'flex-start',
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  bubbleText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  bubbleTextUser: { color: colors.onDark },
  bubbleTextError: { color: colors.danger },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  mutedText: { color: colors.textMuted, fontSize: 12 },
  errorStrip: {
    backgroundColor: colors.dangerBg,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorStripText: { color: colors.danger, fontSize: 11 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 13,
  },
  sendButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  sendButtonText: { ...typography.pillButton, fontSize: 9 },
  disabled: { opacity: 0.45 },
  disclaimer: {
    color: colors.textSubtle,
    fontSize: 10,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
  },
}));
