import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { Body, Button, Chip, ErrorText, Field, Row, Screen, Section } from '@/components/ui';
import { addCustomTrigger, listCustomTriggers, listEntries, saveEntry } from '@/db/tracking';
import {
  DEFAULT_TRIGGERS,
  emptyEntry,
  entryError,
  MOOD_WORDS,
  MOODS,
  normalizeEntry,
  usageOptions,
  type DailyEntry,
} from '@/domain/daily';
import { toLocalDate } from '@/domain/profile';
import { addDays } from '@/domain/progress';
import { substanceLabel } from '@/domain/substances';
import { useProfile } from '@/state/profile';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function Registro() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const params = useLocalSearchParams<{ data?: string }>();
  const today = toLocalDate(new Date());
  const date = params.data && ISO.test(params.data) && params.data <= today ? params.data : today;

  const [entry, setEntry] = useState<DailyEntry | null>(null);
  const [wasOver, setWasOver] = useState(false);
  const [customTriggers, setCustomTriggers] = useState<string[]>([]);
  const [newTrigger, setNewTrigger] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listEntries(db, date), listCustomTriggers(db)]).then(([entries, custom]) => {
      if (!active) return;
      const existing = entries.find((e) => e.date === date);
      setEntry(existing ?? emptyEntry(date));
      setWasOver(existing?.use === 'over');
      setCustomTriggers(custom);
    });
    return () => {
      active = false;
    };
  }, [db, date]);

  if (!entry || !profile) return null;

  const update = (patch: Partial<DailyEntry>) => {
    setEntry({ ...entry, ...patch });
    setError(null);
  };

  const addTrigger = async () => {
    const name = newTrigger.trim();
    if (!name) return;
    await addCustomTrigger(db, name);
    setCustomTriggers((list) => (list.includes(name) ? list : [...list, name]));
    update({ triggers: entry.triggers.includes(name) ? entry.triggers : [...entry.triggers, name] });
    setNewTrigger('');
  };

  const save = async () => {
    const clean = normalizeEntry(entry);
    const message = entryError(clean);
    if (message) return setError(message);
    setSaving(true);
    try {
      await saveEntry(db, clean);
      if (clean.use === 'over' && !wasOver) router.replace({ pathname: '/lapso', params: { data: date } });
      else router.back();
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
      setSaving(false);
    }
  };

  const used = entry.use === 'within' || entry.use === 'over';
  const title = date === today ? 'Registro de hoje' : date === addDays(today, -1) ? 'Registro de ontem' : 'Registro';
  const triggers = [...DEFAULT_TRIGGERS, ...customTriggers.filter((t) => !(DEFAULT_TRIGGERS as readonly string[]).includes(t))];

  return (
    <Screen
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button label="Salvar" onPress={save} disabled={saving} />
        </>
      }>
      <Stack.Screen options={{ title }} />

      <Section title="Como você está?">
        <Row>
          {MOODS.map((m) => (
            <Chip key={m.value} label={`${m.emoji} ${m.label}`} selected={entry.mood === m.value} onPress={() => update({ mood: m.value })} />
          ))}
        </Row>
        <Row>
          {MOOD_WORDS.map((w) => (
            <Chip key={w} label={w} selected={entry.moodWords.includes(w)} onPress={() => update({ moodWords: toggle(entry.moodWords, w) })} />
          ))}
        </Row>
      </Section>

      <Section title="Fissura (vontade de usar)" hint="0 é nenhuma vontade, 10 é a maior vontade possível.">
        <Row>
          {Array.from({ length: 11 }, (_, n) => (
            <Chip key={n} label={String(n)} selected={entry.craving === n} onPress={() => update({ craving: entry.craving === n ? null : n })} />
          ))}
        </Row>
      </Section>

      <Section title={date === today ? 'Você usou hoje?' : 'Você usou nesse dia?'} hint="Não tem resposta errada. Este espaço é seu.">
        {usageOptions(profile.goal).map((o) => (
          <Chip key={o.id} label={o.label} selected={entry.use === o.id} onPress={() => update({ use: o.id })} />
        ))}
        {used ? (
          <>
            <Row>
              {profile.substances.map((s) => (
                <Chip
                  key={s}
                  label={s === 'outras' && profile.otherSubstance ? profile.otherSubstance : substanceLabel(s)}
                  selected={entry.usedSubstances.includes(s)}
                  onPress={() => update({ usedSubstances: toggle(entry.usedSubstances, s) })}
                />
              ))}
            </Row>
            <Field label="Quanto? (opcional)" value={entry.amount} onChangeText={(amount) => update({ amount })} maxLength={100} />
          </>
        ) : null}
      </Section>

      <Section title="O que mexeu com você?" hint="Marque o que aconteceu. Pode criar os seus.">
        <Row>
          {triggers.map((t) => (
            <Chip key={t} label={t} selected={entry.triggers.includes(t)} onPress={() => update({ triggers: toggle(entry.triggers, t) })} />
          ))}
        </Row>
        <Field
          label="Outro gatilho"
          value={newTrigger}
          onChangeText={setNewTrigger}
          onSubmitEditing={addTrigger}
          maxLength={40}
          returnKeyType="done"
        />
        {newTrigger.trim() ? <Button label="Adicionar gatilho" variant="secondary" onPress={addTrigger} /> : null}
      </Section>

      <Section title="Sono e remédios">
        <YesNo label="Dormi bem" value={entry.sleptWell} onChange={(sleptWell) => update({ sleptWell })} />
        <YesNo label="Tomei a medicação" value={entry.tookMedication} onChange={(tookMedication) => update({ tookMedication })} />
      </Section>

      <Section title="Quer anotar algo?">
        <Field label="Nota (opcional)" value={entry.note} onChangeText={(note) => update({ note })} multiline maxLength={1000} />
      </Section>
    </Screen>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean | null) => void }) {
  return (
    <>
      <Body>{label}</Body>
      <Row>
        <Chip label="Sim" selected={value === true} onPress={() => onChange(value === true ? null : true)} />
        <Chip label="Não" selected={value === false} onPress={() => onChange(value === false ? null : false)} />
      </Row>
    </>
  );
}
