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
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { sendHermesMessage } from '@/src/api/hermes';
import { colors, radius } from '@/src/theme';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

const SUGGESTIONS = [
  '¿Qué es S\'Narai?',
  '¿Cómo participo en una oferta?',
  '¿Qué es PBOX y cómo lo reclamo?',
  '¿Qué DAOs hay disponibles?',
  '¿Cómo publico mi app o proyecto?',
];

export default function HermesScreen() {
  const router = useRouter();
  const auth = useAgoraAuth();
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
          text: res.reply || 'Hermes no devolvió una respuesta.',
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hermes no está disponible.');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Hermes no está disponible.',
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
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.back}>← Volver</Text>
          </Pressable>
          <Text style={styles.topTitle}>Hermes</Text>
          <View style={{ width: 54 }} />
        </View>
        <View style={styles.gate}>
          <Text style={styles.gateTitle}>Habla con Hermes</Text>
          <Text style={styles.gateText}>
            Inicia sesión para preguntarle sobre tenants, ofertas, DAOs y PBOX. Hermes sólo lee
            información pública curada y nunca ejecuta pagos ni acciones sin tu confirmación.
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/wallet')}>
            <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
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
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>← Volver</Text>
        </Pressable>
        <Text style={styles.topTitle}>Hermes</Text>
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
            <Text style={styles.welcomeTitle}>Tu guía en Agora</Text>
            <Text style={styles.welcomeText}>
              Pregúntame sobre el catálogo, ofertas, gobernanza o PBOX. No ejecuto acciones ni
              pagos: si algo requiere confirmación, te digo cómo hacerlo en la app.
            </Text>
          </View>
        ) : null}

        <View style={styles.suggestions}>
          {SUGGESTIONS.map((s) => (
            <Pressable
              key={s}
              style={styles.suggestionChip}
              onPress={() => void ask(s)}
              disabled={sending}
            >
              <Text style={styles.suggestionText}>{s}</Text>
            </Pressable>
          ))}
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
            <Text style={styles.mutedText}>Hermes está pensando…</Text>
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
          placeholder="Pregúntale a Hermes..."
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
          <Text style={styles.sendButtonText}>Enviar</Text>
        </Pressable>
      </View>
      <Text style={styles.disclaimer}>
        Hermes es un asistente de IA y puede equivocarse. No es asesoría financiera ni legal.
      </Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
  },
  back: { color: colors.textMuted, fontSize: 13, fontWeight: '600', width: 54 },
  topTitle: { color: colors.white, fontSize: 16, fontWeight: '800' },
  gate: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  gateTitle: { color: colors.white, fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  gateText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  primaryButton: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: { color: colors.onAccent, fontSize: 14, fontWeight: '800' },
  chat: { flex: 1 },
  chatContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  welcomeCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    padding: 16,
    gap: 6,
  },
  welcomeTitle: { color: colors.emerald, fontSize: 16, fontWeight: '800' },
  welcomeText: { color: colors.text, fontSize: 12, lineHeight: 18 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  suggestionChip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  suggestionText: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  bubble: { maxWidth: '88%', borderRadius: radius.lg, padding: 12 },
  bubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: colors.emeraldDark,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
  },
  bubbleAssistant: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleError: {
    alignSelf: 'flex-start',
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: '#7f1d1d',
  },
  bubbleText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  bubbleTextUser: { color: colors.white },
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
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 13,
  },
  sendButton: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sendButtonText: { color: colors.onAccent, fontSize: 12, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  disclaimer: {
    color: colors.textSubtle,
    fontSize: 10,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
  },
});
