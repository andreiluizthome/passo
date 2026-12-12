import { router } from 'expo-router';

import { Body, Button, Card, Screen, Title } from '@/components/ui';
import { dayInPasso, GOALS, toLocalDate } from '@/domain/profile';
import { substanceLabel } from '@/domain/substances';
import { useProfile } from '@/state/profile';

export default function Inicio() {
  const { profile } = useProfile();
  if (!profile) return null;

  const day = dayInPasso(profile.startedOn, toLocalDate(new Date()));
  const goal = GOALS.find((g) => g.id === profile.goal);
  const substances = profile.substances
    .map((s) => (s === 'outras' && profile.otherSubstance ? profile.otherSubstance : substanceLabel(s)))
    .join(', ');

  return (
    <Screen footer={<Button label="Configurações" variant="secondary" onPress={() => router.push('/configuracoes')} />}>
      <Title>Olá, {profile.nickname}</Title>
      <Card>
        <Body secondary>Você está no PASSO há</Body>
        <Title>{day === 1 ? '1 dia' : `${day} dias`}</Title>
      </Card>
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
