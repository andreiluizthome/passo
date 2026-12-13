import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Chip, Field, Row, Screen, Section } from '@/components/ui';
import { addPlanItem, deletePlanItem, listEntries, listPlanItems, type PlanItem } from '@/db/tracking';
import { CVV_PHONE, PLAN_ITEM_MAX, PLAN_SECTIONS, type PlanSectionId } from '@/domain/plan';
import { LIMITS } from '@/domain/profile';
import { topTriggers } from '@/domain/progress';
import { useProfile } from '@/state/profile';
import { space, usePalette } from '@/theme';

export default function Plano() {
  const db = useSQLiteContext();
  const { profile, save } = useProfile();
  const [items, setItems] = useState<PlanItem[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Partial<Record<PlanSectionId | 'motivos', string>>>({});

  const reload = useCallback(async () => {
    setItems(await listPlanItems(db));
  }, [db]);

  useEffect(() => {
    let active = true;
    Promise.all([listPlanItems(db), listEntries(db)]).then(([plan, entries]) => {
      if (!active) return;
      setItems(plan);
      setSuggestions(topTriggers(entries));
    });
    return () => {
      active = false;
    };
  }, [db]);

  if (!profile) return null;

  const add = async (section: PlanSectionId, text: string) => {
    const value = text.trim();
    if (!value) return;
    await addPlanItem(db, section, value);
    setDrafts((d) => ({ ...d, [section]: '' }));
    await reload();
  };

  const remove = async (id: number) => {
    await deletePlanItem(db, id);
    await reload();
  };

  const addReason = async () => {
    const value = drafts.motivos?.trim();
    if (!value || profile.reasons.length >= LIMITS.reasonsMax) return;
    await save({ ...profile, reasons: [...profile.reasons, value] });
    setDrafts((d) => ({ ...d, motivos: '' }));
  };

  const removeReason = (index: number) => save({ ...profile, reasons: profile.reasons.filter((_, i) => i !== index) });

  const riskTexts = items.filter((i) => i.section === 'risco').map((i) => i.text);
  const newSuggestions = suggestions.filter((s) => !riskTexts.includes(s));

  return (
    <Screen>
      <Body secondary>Um plano escrito por você, para os momentos difíceis. Você pode mudar quando quiser.</Body>

      <Section title="Meus motivos">
        {profile.reasons.map((r, i) => (
          <Item key={`${i}-${r}`} text={r} onDelete={() => removeReason(i)} />
        ))}
        {profile.reasons.length < LIMITS.reasonsMax ? (
          <AddField
            label="Novo motivo"
            value={drafts.motivos ?? ''}
            onChange={(v) => setDrafts((d) => ({ ...d, motivos: v }))}
            onAdd={addReason}
          />
        ) : null}
      </Section>

      {PLAN_SECTIONS.map((s) => (
        <Section key={s.id} title={s.title} hint={s.hint}>
          {items
            .filter((i) => i.section === s.id)
            .map((i) => (
              <Item key={i.id} text={i.text} onDelete={() => remove(i.id)} />
            ))}
          {s.id === 'risco' && newSuggestions.length > 0 ? (
            <>
              <Body secondary>Do seu registro diário:</Body>
              <Row>
                {newSuggestions.map((t) => (
                  <Chip key={t} label={`+ ${t}`} selected={false} onPress={() => add('risco', t)} />
                ))}
              </Row>
            </>
          ) : null}
          <AddField
            label="Adicionar"
            value={drafts[s.id] ?? ''}
            onChange={(v) => setDrafts((d) => ({ ...d, [s.id]: v }))}
            onAdd={() => add(s.id, drafts[s.id] ?? '')}
          />
        </Section>
      ))}

      <Section title="Quem me ajuda">
        <Card>
          <Body>CVV: 188, de graça e a qualquer hora.</Body>
          <Button label="Ligar para o CVV (188)" onPress={() => Linking.openURL(`tel:${CVV_PHONE}`)} />
        </Card>
        <Button label="Minhas pessoas de confiança" variant="secondary" onPress={() => router.push('/contatos')} />
      </Section>
    </Screen>
  );
}

function Item({ text, onDelete }: { text: string; onDelete: () => void }) {
  const c = usePalette();
  return (
    <View style={[styles.item, { borderColor: c.border, backgroundColor: c.surface }]}>
      <Text style={[styles.itemText, { color: c.text }]}>{text}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remover: ${text}`} onPress={onDelete} hitSlop={12}>
        <Text style={[styles.remove, { color: c.textSecondary }]}>Remover</Text>
      </Pressable>
    </View>
  );
}

function AddField({ label, value, onChange, onAdd }: { label: string; value: string; onChange: (v: string) => void; onAdd: () => void }) {
  return (
    <>
      <Field label={label} value={value} onChangeText={onChange} onSubmitEditing={onAdd} maxLength={PLAN_ITEM_MAX} returnKeyType="done" />
      {value.trim() ? <Button label="Adicionar" variant="secondary" onPress={onAdd} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: 12, padding: space.md },
  itemText: { flex: 1, fontSize: 17, lineHeight: 24 },
  remove: { fontSize: 15, textDecorationLine: 'underline' },
});
