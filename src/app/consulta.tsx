import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Button, Chip, ErrorText, Field, Row, Screen, Section } from '@/components/ui';
import { deleteAppointment, getAppointment, saveAppointment } from '@/db/care';
import { formatDateBR, parseDateBR, parseTime } from '@/domain/dates';
import { APPOINTMENT_KINDS, appointmentError } from '@/domain/reminders';
import { syncReminders } from '@/notifications';

export default function Consulta() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const [kind, setKind] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getAppointment(db, id).then((a) => {
      if (!a) return;
      setKind(a.kind);
      setDate(formatDateBR(a.startsAt));
      setTime(a.startsAt.slice(11, 16));
      setPlace(a.place);
      setNote(a.note);
    });
  }, [db, id]);

  const save = async () => {
    const d = parseDateBR(date);
    const t = parseTime(time);
    const startsAt = d && t ? `${d}T${t}` : null;
    const problem = appointmentError(kind, startsAt);
    if (problem || !startsAt) return setError(problem);
    await saveAppointment(db, { id, kind, startsAt, place, note });
    await syncReminders(db);
    router.back();
  };

  const remove = () => {
    if (!id) return;
    Alert.alert('Apagar este compromisso?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          await deleteAppointment(db, id);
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
          {id ? <Button label="Apagar" variant="danger" onPress={remove} /> : null}
        </>
      }>
      <Stack.Screen options={{ title: id ? 'Editar compromisso' : 'Novo compromisso' }} />
      <Section title="Tipo">
        <Row>
          {APPOINTMENT_KINDS.map((k) => (
            <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Row>
      </Section>
      <Field label="Data (DD/MM/AAAA)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" placeholder="20/12/2026" maxLength={10} />
      <Field label="Horário (HH:MM)" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="14:30" maxLength={5} />
      <Field label="Local (opcional)" value={place} onChangeText={setPlace} maxLength={150} />
      <Field label="Observação (opcional)" value={note} onChangeText={setNote} multiline maxLength={300} />
    </Screen>
  );
}
