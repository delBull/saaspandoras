import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '@/src/i18n';
import { colors, radius, typography, createThemedStyles, useTheme } from '@/src/theme';

export interface OptionSheetOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Array<OptionSheetOption<T>>;
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <ScrollView style={styles.optionsScroll} showsVerticalScrollIndicator={false}>
            {options.map((option) => {
              const active = option.value === selected;
              return (
                <Pressable
                  key={option.value}
                  style={[styles.option, active && styles.optionActive]}
                  onPress={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {option.label}
                    </Text>
                    {option.hint ? <Text style={styles.optionHint}>{option.hint}</Text> : null}
                  </View>
                  <Text style={[styles.check, active && styles.checkActive]}>{active ? '✓' : ''}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable style={styles.cancel} onPress={onClose}>
            <Text style={styles.cancelText}>{t('CANCELAR', 'CANCEL')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = createThemedStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9,9,11,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: 4,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 4,
  },
  optionsScroll: { maxHeight: 420 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    marginBottom: 8,
  },
  optionActive: {
    backgroundColor: colors.inkBg,
    borderColor: colors.inkBg,
  },
  optionLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
  optionLabelActive: { color: colors.onDark },
  optionHint: { color: colors.textSubtle, fontSize: 10.5, marginTop: 3 },
  check: { color: colors.ink, fontSize: 16, fontWeight: '900', width: 18, textAlign: 'center' },
  checkActive: { color: colors.accent },
  cancel: { alignItems: 'center', paddingVertical: 12, marginTop: 2 },
  cancelText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
}));
