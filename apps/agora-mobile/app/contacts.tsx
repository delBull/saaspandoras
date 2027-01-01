import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';
import {
  getSavedContacts,
  saveSavedContacts,
  type SavedContact,
} from '@/src/profile/storage';

export default function ContactsScreen() {
  useTheme();
  const { t } = useI18n();
  const [contacts, setContacts] = useState<SavedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wallet, setWallet] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setContacts(await getSavedContacts());
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addContact() {
    setFormError(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanWallet = wallet.trim();
    if (!cleanName) {
      setFormError(t('Escribe el nombre del contacto.', 'Enter the contact name.'));
      return;
    }
    if (!cleanEmail && !cleanWallet) {
      setFormError(t('Agrega un correo o una wallet para poder contactarlo.', 'Add an email or wallet so you can contact them.'));
      return;
    }
    if (cleanWallet && !/^0x[a-fA-F0-9]{40}$/.test(cleanWallet)) {
      setFormError(t('La wallet debe tener el formato 0x… de 42 caracteres.', 'The wallet must use the 0x… format of 42 characters.'));
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError(t('Escribe un correo válido.', 'Enter a valid email.'));
      return;
    }
    const next: SavedContact[] = [
      {
        id: `${Date.now()}`,
        name: cleanName,
        email: cleanEmail || undefined,
        wallet: cleanWallet || undefined,
        note: note.trim() || undefined,
        createdAt: new Date().toISOString(),
      },
      ...contacts,
    ];
    try {
      await saveSavedContacts(next);
      setContacts(next);
      setName('');
      setEmail('');
      setWallet('');
      setNote('');
    } catch {
      setFormError(t('No se pudo guardar el contacto en este dispositivo.', 'Could not save the contact on this device.'));
    }
  }

  function confirmRemove(contact: SavedContact) {
    Alert.alert(t('Eliminar contacto', 'Delete contact'), t(`¿Eliminar a ${contact.name} de tus contactos?`, `Delete ${contact.name} from your contacts?`), [
      { text: t('Cancelar', 'Cancel'), style: 'cancel' },
      {
        text: t('Eliminar', 'Delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const next = contacts.filter((c) => c.id !== contact.id);
            try {
              await saveSavedContacts(next);
              setContacts(next);
            } catch {
              Alert.alert(t('No se pudo eliminar', 'Could not delete'), t('Intenta de nuevo.', 'Try again.'));
            }
          })();
        },
      },
    ]);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: t('Contactos', 'Contacts'), headerBackTitle: t('Atrás', 'Back') }} />
      <View style={styles.hero}>
        <Text style={typography.eyebrow}>{t('AGENDA LOCAL', 'LOCAL ADDRESS BOOK')}</Text>
        <Text style={styles.heroTitle}>{t('CONTACTOS', 'CONTACTS')}</Text>
        <Text style={styles.heroText}>
          {t(
            'Guarda personas de confianza con su correo o wallet. Los contactos se guardan sólo en este dispositivo; no se sincronizan ni se envían a ningún servidor.',
            'Save trusted people with their email or wallet. Contacts are stored only on this device; they are never synced or sent to any server.',
          )}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('NUEVO CONTACTO', 'NEW CONTACT')}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('Nombre', 'Name')}
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t('Correo (opcional)', 'Email (optional)')}
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          value={wallet}
          onChangeText={setWallet}
          placeholder={t('Wallet 0x… (opcional)', 'Wallet 0x… (optional)')}
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('Nota (opcional)', 'Note (optional)')}
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
        {formError ? <Text style={styles.errorInline}>{formError}</Text> : null}
        <Pressable style={styles.primaryBtn} onPress={() => void addContact()}>
          <Text style={styles.primaryBtnText}>{t('GUARDAR CONTACTO', 'SAVE CONTACT')}</Text>
        </Pressable>
      </View>

      {loading ? null : contacts.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.mutedText}>{t('Aún no tienes contactos guardados.', 'You have no saved contacts yet.')}</Text>
        </View>
      ) : (
        <View style={styles.listCard}>
          {contacts.map((contact, index) => (
            <View key={contact.id} style={[styles.row, index > 0 && styles.rowBorder]}>
              <View style={styles.rowIcon}>
                <Text style={styles.rowIconText}>
                  {contact.name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{contact.name}</Text>
                {contact.email ? <Text style={styles.rowMeta}>{contact.email}</Text> : null}
                {contact.wallet ? (
                  <Text style={styles.rowWallet} numberOfLines={1}>
                    {contact.wallet}
                  </Text>
                ) : null}
                {contact.note ? <Text style={styles.rowMeta}>{contact.note}</Text> : null}
              </View>
              <Pressable onPress={() => confirmRemove(contact)} hitSlop={8}>
                <Text style={styles.remove}>×</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 15 },
  hero: { gap: 8, paddingTop: 6 },
  heroTitle: {
    ...typography.display,
    fontSize: 32,
    lineHeight: 33,
    letterSpacing: -1.3,
  },
  heroText: { color: colors.textMuted, fontSize: 12.5, lineHeight: 19 },
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 11,
    ...shadow.card,
  },
  sectionTitle: { ...typography.sectionTitle, fontSize: 11, color: colors.textMuted },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
  },
  errorInline: { color: colors.danger, fontSize: 11 },
  primaryBtn: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 2,
  },
  primaryBtnText: { ...typography.pillButton, fontSize: 9.5 },
  emptyBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 24,
    alignItems: 'center',
  },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  listCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    ...shadow.soft,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 13 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconText: { color: colors.accent, fontSize: 16, fontWeight: '900', fontStyle: 'italic' },
  rowName: { color: colors.text, fontSize: 14, fontWeight: '800' },
  rowMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  rowWallet: { color: colors.textSubtle, fontSize: 10, fontFamily: 'Menlo', marginTop: 2 },
  remove: { color: colors.textSubtle, fontSize: 24, fontWeight: '300', paddingHorizontal: 4 },
}));
