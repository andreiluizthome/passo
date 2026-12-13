import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Body, Button, Chip, ErrorText, Field, Row, Screen, Section } from '@/components/ui';
import { deleteMedication, getMedication, saveMedication } from '@/db/care';
import { formatDateBR, parseDateBR, parseTime } from '@/domain/dates';
import { toLocalDate } from '@/domain/profile';
import { addDays } from '@/domain/progress';
import { medicationError } from '@/domain/reminders';
import { syncReminders } from '@/notifications';

const toNumber = (text: string) => Number(text.replace(',', '.'));

export default function Remedio() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const today = toLocalDate(new Date());
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [times, setTimes] = useState<string[]>([]);
  const [newTime, setNewTime] = useState('');
  const [startOn, setStartOn] = useState(today);
  const [endText, setEndText] = useState('');
  const [stockText, setStockText] = useState('');
  const [unitsText, setUnitsText] = useState('1');
  const [sideEffects, setSideEffects] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getMedication(db, id).then((m) => {
      if (!m) return;
      setName(m.name);
      setDose(m.dose);
      setTimes(m.times);
      setStartOn(m.startOn);
      setEndText(m.endOn ? formatDateBR(m.endOn) : '');
      setStockText(m.stock === null ? '' : String(m.stock).replace('.', ','));
      setUnitsText(String(m.unitsPerDose).replace('.', ','));
      setSideEffects(m.sideEffects);
    });
  }, [db, id]);

  const addTime = () => {
    const t = parseTime(newTime);
    if (!t) return setError('Confira o horário (HH:MM).');
    setTimes((list) => [...new Set([...list, t])].sort());
    setNewTime('');
    setError(null);
  };

  const save = async () => {
    const unitsPerDose = toNumber(unitsText);
    const problem = medicationError({ name, times, unitsPerDose, stockText, endText });
    if (problem) return setError(problem);
    const endOn = endText.trim() ? parseDateBR(endText) : null;
    if (endText.trim() && !endOn) return setError('Confira a data de término (DD/MM/AAAA).');
    await saveMedication(db, {
      id,
      name,
      dose,
      times,
      startOn,
      endOn,
      stock: stockText.trim() ? toNumber(stockText) : null,
      unitsPerDose,
      sideEffects,
    });
    await syncReminders(db);
    router.back();
  };

  const stop = async () => {
    if (!id) return;
    await saveMedication(db, {
      id,
      name,
      dose,
      times,
      startOn,
      endOn: addDays(today, -1) < startOn ? startOn : addDays(today, -1),
      stock: stockText.trim() ? toNumber(stockText) : null,
      unitsPerDose: toNumber(unitsText) || 1,
      sideEffects,
    });
    await syncReminders(db);
    router.back();
  };

  const remove = () => {
    if (!id) return;
    Alert.alert('Apagar este remédio e o histórico dele?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          await deleteMedication(db, id);
          await syncReminders(db);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button label="Salvar" onPress={save} />
        </>
      }>
      <Stack.Screen options={{ title: id ? 'Editar remédio' : 'Novo remédio' }} />
      <Field label="Nome do remédio" value={name} onChangeText={setName} maxLength={60} />
      <Field label="Dose (opcional)" value={dose} onChangeText={setDose} placeholder="Ex.: 1 comprimido de 50 mg" maxLength={60} />

      <Section title="Horários">
        <Row>
          {times.map((t) => (
            <Chip key={t} label={`${t}  ✕`} selected onPress={() => setTimes(times.filter((x) => x !== t))} />
          ))}
        </Row>
        <Field label="Novo horário (HH:MM)" value={newTime} onChangeText={setNewTime} keyboardType="numbers-and-punctuation" placeholder="08:00" maxLength={5} onSubmitEditing={addTime} />
        <Button label="Adicionar horário" variant="secondary" onPress={addTime} />
      </Section>

      <Field label="Tomar até (DD/MM/AAAA, opcional)" value={endText} onChangeText={setEndText} keyboardType="numbers-and-punctuation" maxLength={10} />

      <Section title="Estoque (opcional)" hint="Para avisar quando estiver acabando.">
        <Field label="Quantidade em casa" value={stockText} onChangeText={setStockText} keyboardType="decimal-pad" placeholder="Ex.: 30" maxLength={6} />
        <Field label="Quantidade por dose" value={unitsText} onChangeText={setUnitsText} keyboardType="decimal-pad" maxLength={4} />
      </Section>

      <Field label="Efeitos que você percebeu (opcional)" value={sideEffects} onChangeText={setSideEffects} multiline maxLength={500} />
      <Body secondary>Os efeitos anotados aqui ajudam a conversar com quem receitou.</Body>

      {id ? (
        <>
          <Button label="Parei de tomar" variant="secondary" onPress={stop} />
          <Button label="Apagar" variant="danger" onPress={remove} />
        </>
      ) : null}
    </Screen>
  );
}
