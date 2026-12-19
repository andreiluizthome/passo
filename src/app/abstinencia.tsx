import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { Body, Button, Chip, ErrorText, Field, Row, Screen, Title } from '@/components/ui';
import { deleteSetting, getSetting, setSetting } from '@/db/repository';
import { formatDateBR, parseDateBR } from '@/domain/dates';
import { toLocalDate } from '@/domain/profile';
import { cleanSinceError, daysToDate } from '@/domain/progress';

type Mode = 'dias' | 'data';

export default function Abstinencia() {
  const db = useSQLiteContext();
  const today = toLocalDate(new Date());
  const [mode, setMode] = useState<Mode>('dias');
  const [days, setDays] = useState('');
  const [date, setDate] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSetting(db, 'clean_since').then((v) => {
      if (!v) return;
      setSaved(v);
      setDate(formatDateBR(v));
      setMode('data');
    });
  }, [db]);

  const save = async () => {
    const since = mode === 'dias' ? daysToDate(days, today) : parseDateBR(date);
    if (mode === 'dias' && !since) return setError('Escreva quantos dias, com números. Ex.: 45');
    const problem = cleanSinceError(since, today);
    if (problem || !since) return setError(problem);
    await setSetting(db, 'clean_since', since);
    router.back();
  };

  const clear = async () => {
    await deleteSetting(db, 'clean_since');
    router.back();
  };

  return (
    <Screen
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button label="Salvar" onPress={save} />
          {saved ? <Button label="Contar só a partir do PASSO" variant="secondary" onPress={clear} /> : null}
        </>
      }>
      <Title>Desde quando você está sem usar?</Title>
      <Body secondary>
        Se você já estava sem usar antes de baixar o PASSO, esses dias contam. O contador começa daí, e não do zero.
      </Body>
      <Row>
        <Chip label="Quantos dias" selected={mode === 'dias'} onPress={() => { setMode('dias'); setError(null); }} />
        <Chip label="Desde uma data" selected={mode === 'data'} onPress={() => { setMode('data'); setError(null); }} />
      </Row>
      {mode === 'dias' ? (
        <Field
          label="Quantos dias sem usar, contando hoje"
          value={days}
          onChangeText={(t) => { setDays(t); setError(null); }}
          keyboardType="number-pad"
          placeholder="45"
          maxLength={5}
        />
      ) : (
        <Field
          label="Primeiro dia sem usar (DD/MM/AAAA)"
          value={date}
          onChangeText={(t) => { setDate(t); setError(null); }}
          keyboardType="numbers-and-punctuation"
          placeholder="01/11/2026"
          maxLength={10}
        />
      )}
      <Body secondary>Se acontecer um lapso depois, é só registrar no dia. O total de dias sem uso não se perde.</Body>
    </Screen>
  );
}
