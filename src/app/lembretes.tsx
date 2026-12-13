import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { Body, Button, Card, Chip, ErrorText, Row, Screen, Section } from '@/components/ui';
import { listAppointments, listDoseLogs, listMedications, logDose, setAttended } from '@/db/care';
import { describeDateTime, localDateTime } from '@/domain/dates';
import { toLocalDate } from '@/domain/profile';
import { addDays } from '@/domain/progress';
import {
  adherence,
  daysOfStock,
  dosesOn,
  isActiveOn,
  LOW_STOCK_DAYS,
  type Appointment,
  type DoseLog,
  type Medication,
} from '@/domain/reminders';
import { ensurePermission, syncReminders } from '@/notifications';

function fetchAll(db: SQLiteDatabase) {
  const weekAgo = addDays(toLocalDate(new Date()), -6);
  return Promise.all([listAppointments(db), listMedications(db), listDoseLogs(db, weekAgo)]);
}

export default function Lembretes() {
  const db = useSQLiteContext();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const today = toLocalDate(new Date());
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -i));

  const load = useCallback(async () => {
    const [a, m, l] = await fetchAll(db);
    setAppointments(a);
    setMeds(m);
    setLogs(l);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchAll(db).then(([a, m, l]) => {
        if (!active) return;
        setAppointments(a);
        setMeds(m);
        setLogs(l);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const add = async (path: '/consulta' | '/remedio') => {
    setPermissionDenied(!(await ensurePermission()));
    router.push(path);
  };

  const mark = async (m: Medication, time: string, status: 'taken' | 'skipped') => {
    await logDose(db, m.id, today, time, status);
    await load();
  };

  const answer = async (a: Appointment, attended: boolean) => {
    await setAttended(db, a.id, attended);
    await load();
    void syncReminders(db);
  };

  const now = new Date();
  const upcoming = appointments.filter((a) => localDateTime(a.startsAt) >= now);
  const past = appointments.filter((a) => localDateTime(a.startsAt) < now).reverse();
  const activeMeds = meds.filter((m) => isActiveOn(m, today) || m.startOn > today);
  const endedMeds = meds.filter((m) => !activeMeds.includes(m));

  return (
    <Screen>
      <ErrorText>
        {permissionDenied
          ? 'As notificações estão desligadas. Ligue nas configurações do celular para receber os avisos.'
          : null}
      </ErrorText>

      <Section title="Remédios de hoje">
        {activeMeds.length === 0 ? <Body secondary>Nenhum remédio cadastrado.</Body> : null}
        {activeMeds.map((m) => {
          const stockDays = daysOfStock(m);
          const rate = adherence(m, logs, week);
          return (
            <Card key={m.id}>
              <Body>
                {m.name}
                {m.dose ? ` · ${m.dose}` : ''}
              </Body>
              {dosesOn(m, logs, today).map((d) => (
                <Row key={d.time}>
                  <Body>{d.time}</Body>
                  <Chip label="Tomei" selected={d.status === 'taken'} onPress={() => mark(m, d.time, 'taken')} />
                  <Chip label="Pulei" selected={d.status === 'skipped'} onPress={() => mark(m, d.time, 'skipped')} />
                </Row>
              ))}
              {rate !== null ? <Body secondary>Últimos 7 dias: {Math.round(rate * 100)}% das doses marcadas como tomadas.</Body> : null}
              {stockDays !== null && stockDays <= LOW_STOCK_DAYS ? (
                <ErrorText>
                  {stockDays === 0 ? 'O remédio acabou.' : `Dá para mais ${stockDays === 1 ? '1 dia' : `${stockDays} dias`}.`} Vale
                  providenciar mais.
                </ErrorText>
              ) : null}
              <Button label="Editar" variant="secondary" onPress={() => router.push({ pathname: '/remedio', params: { id: m.id } })} />
            </Card>
          );
        })}
        <Button label="Novo remédio" onPress={() => add('/remedio')} />
      </Section>

      <Section title="Próximos compromissos">
        {upcoming.length === 0 ? <Body secondary>Nenhum compromisso marcado.</Body> : null}
        {upcoming.map((a) => (
          <Card key={a.id}>
            <Body>{a.kind}</Body>
            <Body secondary>{describeDateTime(a.startsAt)}</Body>
            {a.place ? <Body secondary>{a.place}</Body> : null}
            {a.place ? (
              <Button
                label="Abrir no mapa"
                variant="secondary"
                onPress={() =>
                  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.place)}`).catch(() => undefined)
                }
              />
            ) : null}
            <Button label="Editar" variant="secondary" onPress={() => router.push({ pathname: '/consulta', params: { id: a.id } })} />
          </Card>
        ))}
        <Button label="Novo compromisso" onPress={() => add('/consulta')} />
      </Section>

      {past.length > 0 ? (
        <Section title="Compromissos que passaram">
          {past.slice(0, 10).map((a) => (
            <Card key={a.id}>
              <Body>{a.kind}</Body>
              <Body secondary>{describeDateTime(a.startsAt)}</Body>
              <Body>Você foi?</Body>
              <Row>
                <Chip label="Fui" selected={a.attended === true} onPress={() => answer(a, true)} />
                <Chip label="Não fui" selected={a.attended === false} onPress={() => answer(a, false)} />
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}

      {endedMeds.length > 0 ? (
        <Section title="Remédios encerrados">
          {endedMeds.map((m) => (
            <Button key={m.id} label={m.name} variant="secondary" onPress={() => router.push({ pathname: '/remedio', params: { id: m.id } })} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
