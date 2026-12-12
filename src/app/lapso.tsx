import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking } from 'react-native';

import { Body, Button, Card, Chip, ErrorText, Field, Screen, Section, Title } from '@/components/ui';
import { addPlanItem, saveLapseReflection } from '@/db/tracking';
import { CVV_PHONE, HARM_REDUCTION_TIPS } from '@/domain/plan';
import { toLocalDate } from '@/domain/profile';

export default function Lapso() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ data?: string }>();
  const date = params.data ?? toLocalDate(new Date());
  const [before, setBefore] = useState('');
  const [trigger, setTrigger] = useState('');
  const [nextTime, setNextTime] = useState('');
  const [addToPlan, setAddToPlan] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    try {
      if (before.trim() || trigger.trim() || nextTime.trim()) {
        await saveLapseReflection(db, { date, before, trigger, nextTime });
        if (addToPlan && nextTime.trim()) await addPlanItem(db, 'em_vez', nextTime);
      }
      router.dismissTo('/');
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
    }
  };

  return (
    <Screen
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button label="Concluir" onPress={finish} />
        </>
      }>
      <Title>Tudo bem. Um lapso não apaga o seu caminho.</Title>
      <Body>
        Recaídas fazem parte do tratamento para muita gente. O que importa agora é cuidar de você e aprender com o que
        aconteceu. Seu total de dias continua guardado.
      </Body>

      <Card>
        <Body>Se precisar conversar agora, o CVV atende pelo 188, de graça e a qualquer hora.</Body>
        <Button label="Ligar para o CVV (188)" onPress={() => Linking.openURL(`tel:${CVV_PHONE}`)} />
      </Card>

      <Section title="Para se cuidar agora">
        {HARM_REDUCTION_TIPS.map((tip) => (
          <Body key={tip}>• {tip}</Body>
        ))}
      </Section>

      <Section title="Se quiser, pense um pouco" hint="Responder é opcional.">
        <Field label="O que aconteceu antes?" value={before} onChangeText={setBefore} multiline maxLength={500} />
        <Field label="O que despertou a vontade?" value={trigger} onChangeText={setTrigger} multiline maxLength={500} />
        <Field label="O que pode ajudar da próxima vez?" value={nextTime} onChangeText={setNextTime} multiline maxLength={200} />
        {nextTime.trim() ? (
          <Chip label="Adicionar ao meu plano" selected={addToPlan} onPress={() => setAddToPlan(!addToPlan)} />
        ) : null}
      </Section>
    </Screen>
  );
}
