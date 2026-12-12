import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, space, usePalette } from '@/theme';

export function Screen({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  const c = usePalette();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Title({ children }: PropsWithChildren) {
  const c = usePalette();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
      {children}
    </Text>
  );
}

export function Body({ children, secondary }: PropsWithChildren<{ secondary?: boolean }>) {
  const c = usePalette();
  return <Text style={[styles.body, { color: secondary ? c.textSecondary : c.text }]}>{children}</Text>;
}

export function ErrorText({ children }: PropsWithChildren) {
  const c = usePalette();
  if (!children) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.body, { color: c.danger }]}>
      {children}
    </Text>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', disabled }: ButtonProps) {
  const c = usePalette();
  const bg = variant === 'primary' ? c.primary : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'danger' ? c.danger : c.primary;
  const border = variant === 'danger' ? c.danger : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      <Text style={[styles.buttonLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

type ChoiceProps = {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  multiple?: boolean;
};

export function Choice({ label, description, selected, onPress, multiple }: ChoiceProps) {
  const c = usePalette();
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      onPress={onPress}
      style={[
        styles.choice,
        { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surface },
      ]}>
      <Text style={[styles.choiceLabel, { color: c.text }]}>{label}</Text>
      {description ? <Text style={[styles.body, { color: c.textSecondary }]}>{description}</Text> : null}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const c = usePalette();
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textSecondary}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }, style]}
        {...rest}
      />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.chip,
        { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surface },
      ]}>
      <Text style={[styles.chipLabel, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children }: PropsWithChildren) {
  return <View style={styles.row}>{children}</View>;
}

export function Section({ title, hint, children }: PropsWithChildren<{ title: string; hint?: string }>) {
  const c = usePalette();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.text }]}>
        {title}
      </Text>
      {hint ? <Text style={[styles.hint, { color: c.textSecondary }]}>{hint}</Text> : null}
      {children}
    </View>
  );
}

export function Card({ children }: PropsWithChildren) {
  const c = usePalette();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 32 },
  body: { fontSize: 17, lineHeight: 24 },
  button: {
    minHeight: 52,
    borderRadius: radius,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  buttonLabel: { fontSize: 17, fontWeight: '600' },
  choice: { borderWidth: 1.5, borderRadius: radius, padding: space.md, gap: space.xs, minHeight: 52 },
  choiceLabel: { fontSize: 18, fontWeight: '600' },
  field: { gap: space.xs },
  fieldLabel: { fontSize: 15 },
  input: { borderWidth: 1.5, borderRadius: radius, padding: space.md, fontSize: 17, minHeight: 52 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingVertical: space.sm, paddingHorizontal: space.md, minHeight: 44, justifyContent: 'center' },
  chipLabel: { fontSize: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  section: { gap: space.sm, marginTop: space.sm },
  sectionTitle: { fontSize: 19, fontWeight: '700' },
  hint: { fontSize: 15, lineHeight: 21 },
  card: { borderWidth: 1, borderRadius: radius, padding: space.md, gap: space.sm },
});
