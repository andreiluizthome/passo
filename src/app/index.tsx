import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Body, Button, Card, Screen, Title } from '@/components/ui';
import { getSetting } from '@/db/repository';
import { listEntries } from '@/db/tracking';
import type { DailyEntry } from '@/domain/daily';
import { GOALS, toLocalDate } from '@/domain/profile';
import { addDays, computeProgress, milestoneMessage, nextMilestone, RISK_MESSAGES, riskAlert } from '@/domain/progress';
import { substanceLabel } from '@/domain/substances';
import { useProfile } from '@/state/profile';

const days = (n: number) => (n === 1 ? '1 dia' : `${n} dias`);

export default function Inicio() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const [entries, setEntries] = useState<DailyEntry[] | null>(null);
  const [hideCounter, setHideCounter] = useState(false);
  const [cleanSince, setCleanSince] = useState<string | null>(null);
  const today = toLocalDate(new Date());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([listEntries(db), getSetting(db, 'hide_counter'), getSetting(db, 'clean_since')]).then(
        ([list, hide, since]) => {
          if (!active) return;
          setEntries(list);
          setHideCounter(hide === '1');
          setCleanSince(since);
        },
      );
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!profile || !entries) return null;

  const isAbstinence = profile.goal === 'abstinencia';
  const progress = computeProgress(entries, profile.startedOn, today, profile.goal, isAbstinence ? cleanSince : null);
  const milestone = milestoneMessage(progress.streak);
  const next = nextMilestone(progress.streak);
  const risk = riskAlert(entries, today);
  const goal = GOALS.find((g) => g.id === profile.goal);
  const yesterday = addDays(today, -1);
  const hasToday = entries.some((e) => e.date === today);
  const missingYesterday = yesterday >= profile.startedOn && !entries.some((e) => e.date === yesterday);
  const substances = profile.substances
    .map((s) => (s === 'outras' && profile.otherSubstance ? profile.otherSubstance : substanceLabel(s)))
    .join(', ');

  return (
    <Screen footer={<Button label="Configurações" variant="secondary" onPress={() => router.push('/configuracoes')} />}>
      <Title>Olá, {profile.nickname}</Title>
      <Button label="Preciso de ajuda agora" variant="danger" onPress={() => router.push('/crise')} />

      {risk ? (
        <Card>
          <Body>{RISK_MESSAGES[risk]}</Body>
          <Button label="Abrir meu plano" onPress={() => router.push('/plano')} />
        </Card>
      ) : null}

      {hideCounter ? null : (
        <Card>
          <Title>{days(progress.streak)}</Title>
          <Body secondary>{progress.label.streak}</Body>
          <Body>
            {progress.priorDays > 0
              ? `${days(progress.totalGood)} ${progress.label.total}, contando ${days(progress.priorDays)} antes do PASSO.`
              : `${days(progress.totalGood)} ${progress.label.total}, de ${days(progress.totalDays)} no PASSO.`}
          </Body>
          {milestone ? <Body>{milestone}</Body> : null}
          {!milestone && next ? <Body secondary>Próximo marco: {days(next)}.</Body> : null}
          {isAbstinence ? (
            <Button
              label={cleanSince ? 'Mudar a data em que parei' : 'Já estava sem usar antes? Conte aqui'}
              variant="secondary"
              onPress={() => router.push('/abstinencia')}
            />
          ) : null}
        </Card>
      )}

      <Button
        label={hasToday ? 'Editar o registro de hoje' : 'Registrar o dia de hoje'}
        onPress={() => router.push({ pathname: '/registro', params: { data: today } })}
      />
      {missingYesterday ? (
        <Button
          label="Registrar ontem"
          variant="secondary"
          onPress={() => router.push({ pathname: '/registro', params: { data: yesterday } })}
        />
      ) : null}
      <Button label="Meu plano" variant="secondary" onPress={() => router.push('/plano')} />
      <Button label="Lembretes de consulta e remédio" variant="secondary" onPress={() => router.push('/lembretes')} />
      <Button label="Anotações para a consulta" variant="secondary" onPress={() => router.push('/anotacoes')} />
      <Button label="Achar um CAPS perto de mim" variant="secondary" onPress={() => router.push('/caps')} />

      <Card>
        <Body secondary>Sua meta</Body>
        <Body>{goal?.label}</Body>
        <Body secondary>Cuidando de: {substances}</Body>
      </Card>

      {profile.reasons.length > 0 ? (
        <Card>
          <Body secondary>Seus motivos</Body>
          {profile.reasons.map((r, i) => (
            <Body key={i}>• {r}</Body>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
