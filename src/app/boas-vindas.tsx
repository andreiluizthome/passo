import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Body, Button, Choice, ErrorText, Field, Screen, Title } from '@/components/ui';
import {
  draftToProfile,
  EMPTY_DRAFT,
  GOALS,
  LIMITS,
  toLocalDate,
  validateField,
  type DraftField,
  type ProfileDraft,
} from '@/domain/profile';
import { setSetting } from '@/db/repository';
import { cleanSinceError, daysToDate } from '@/domain/progress';
import { SUBSTANCES, type SubstanceId } from '@/domain/substances';
import { useProfile } from '@/state/profile';

type Step = 'idade' | 'apelido' | 'substancias' | 'meta' | 'motivos';
const STEPS: Step[] = ['idade', 'apelido', 'substancias', 'meta', 'motivos'];
const FIELDS: Record<Step, DraftField[]> = {
  idade: ['isAdult'],
  apelido: ['nickname'],
  substancias: ['substances', 'otherSubstance'],
  meta: ['goal'],
  motivos: ['reasons'],
};

export default function BoasVindas() {
  const { save } = useProfile();
  const db = useSQLiteContext();
  const [cleanDays, setCleanDays] = useState('');
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const step = STEPS[stepIndex];

  const update = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  const next = async () => {
    for (const field of FIELDS[step]) {
      const message = validateField(draft, field);
      if (message) return setError(message);
    }
    const today = toLocalDate(new Date());
    const cleanSince = draft.goal === 'abstinencia' && cleanDays.trim() ? daysToDate(cleanDays, today) : null;
    if (step === 'meta' && draft.goal === 'abstinencia' && cleanDays.trim()) {
      const problem = cleanSince ? cleanSinceError(cleanSince, today) : 'Escreva quantos dias, com números. Ex.: 45';
      if (problem) return setError(problem);
    }
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(stepIndex + 1);
      return;
    }
    const result = draftToProfile(draft, today);
    if (!result.ok) return setError(result.error);
    setSaving(true);
    try {
      if (cleanSince) await setSetting(db, 'clean_since', cleanSince);
      await save(result.profile);
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
      setSaving(false);
    }
  };

  const back = () => {
    setError(null);
    setStepIndex(Math.max(0, stepIndex - 1));
  };

  if (draft.isAdult === false) return <UnderAge onBack={() => update({ isAdult: null })} />;

  const isLast = stepIndex === STEPS.length - 1;
  return (
    <Screen
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button label={isLast ? 'Começar' : 'Continuar'} onPress={next} disabled={saving} />
          {stepIndex > 0 ? <Button label="Voltar" variant="secondary" onPress={back} /> : null}
        </>
      }>
      <Body secondary>
        Passo {stepIndex + 1} de {STEPS.length}
      </Body>
      {step === 'idade' && <AgeStep draft={draft} update={update} />}
      {step === 'apelido' && <NicknameStep draft={draft} update={update} />}
      {step === 'substancias' && <SubstancesStep draft={draft} update={update} />}
      {step === 'meta' && (
        <GoalStep
          draft={draft}
          update={update}
          cleanDays={cleanDays}
          setCleanDays={(t) => {
            setCleanDays(t);
            setError(null);
          }}
        />
      )}
      {step === 'motivos' && <ReasonsStep draft={draft} update={update} />}
    </Screen>
  );
}

type StepProps = { draft: ProfileDraft; update: (patch: Partial<ProfileDraft>) => void };

function AgeStep({ draft, update }: StepProps) {
  return (
    <>
      <Title>Boas-vindas ao PASSO</Title>
      <Body>
        Um espaço seu para acompanhar o tratamento, no seu ritmo. Tudo o que você registrar fica só neste celular.
      </Body>
      <Body>Você tem 18 anos ou mais?</Body>
      <Choice label="Sim, tenho 18 anos ou mais" selected={draft.isAdult === true} onPress={() => update({ isAdult: true })} />
      <Choice label="Não" selected={false} onPress={() => update({ isAdult: false })} />
      <Button label="Já uso o PASSO e tenho uma cópia" variant="secondary" onPress={() => router.push('/copia')} />
    </>
  );
}

function NicknameStep({ draft, update }: StepProps) {
  return (
    <>
      <Title>Como quer ser chamado?</Title>
      <Body secondary>Pode ser um apelido. Não precisa do nome completo.</Body>
      <Field
        label="Apelido"
        value={draft.nickname}
        onChangeText={(nickname) => update({ nickname })}
        maxLength={LIMITS.nicknameMax}
        autoCapitalize="words"
        autoComplete="off"
        returnKeyType="done"
      />
    </>
  );
}

function SubstancesStep({ draft, update }: StepProps) {
  const toggle = (id: SubstanceId) => {
    const has = draft.substances.includes(id);
    update({ substances: has ? draft.substances.filter((s) => s !== id) : [...draft.substances, id] });
  };
  return (
    <>
      <Title>Com o que você quer cuidar?</Title>
      <Body secondary>Pode marcar mais de uma.</Body>
      <View style={{ gap: 8 }}>
        {SUBSTANCES.map((s) => (
          <Choice key={s.id} multiple label={s.label} selected={draft.substances.includes(s.id)} onPress={() => toggle(s.id)} />
        ))}
      </View>
      {draft.substances.includes('outras') ? (
        <Field
          label="Qual outra?"
          value={draft.otherSubstance}
          onChangeText={(otherSubstance) => update({ otherSubstance })}
          maxLength={LIMITS.otherSubstanceMax}
        />
      ) : null}
    </>
  );
}

function GoalStep({
  draft,
  update,
  cleanDays,
  setCleanDays,
}: StepProps & { cleanDays: string; setCleanDays: (text: string) => void }) {
  return (
    <>
      <Title>Qual é a sua meta agora?</Title>
      <Body secondary>As duas são caminhos válidos. Você pode mudar quando quiser.</Body>
      {GOALS.map((g) => (
        <Choice
          key={g.id}
          label={g.label}
          description={g.description}
          selected={draft.goal === g.id}
          onPress={() => update({ goal: g.id })}
        />
      ))}
      {draft.goal === 'abstinencia' ? (
        <>
          <Body secondary>
            Já está sem usar? Conte há quantos dias, contando hoje, e o contador começa daí. Pode deixar em branco.
          </Body>
          <Field
            label="Dias sem usar (opcional)"
            value={cleanDays}
            onChangeText={setCleanDays}
            keyboardType="number-pad"
            placeholder="45"
            maxLength={5}
          />
        </>
      ) : null}
    </>
  );
}

function ReasonsStep({ draft, update }: StepProps) {
  const slots = Array.from({ length: 3 }, (_, i) => draft.reasons[i] ?? '');
  const setReason = (i: number, text: string) => {
    const reasons = [...slots];
    reasons[i] = text;
    update({ reasons });
  };
  return (
    <>
      <Title>Seus motivos</Title>
      <Body secondary>
        Por que você quer mudar? Eles aparecem na tela inicial para lembrar você nos dias difíceis. Pode deixar em branco e
        escrever depois.
      </Body>
      {slots.map((value, i) => (
        <Field
          key={i}
          label={`Motivo ${i + 1}`}
          value={value}
          onChangeText={(text) => setReason(i, text)}
          maxLength={LIMITS.reasonMax}
          multiline
        />
      ))}
    </>
  );
}

function UnderAge({ onBack }: { onBack: () => void }) {
  return (
    <Screen footer={<Button label="Voltar" variant="secondary" onPress={onBack} />}>
      <Title>O PASSO é para maiores de 18 anos</Title>
      <Body>
        Se você quer ajuda com álcool ou outras drogas, procure a unidade de saúde do seu bairro ou um CAPS. Converse
        também com um adulto de confiança.
      </Body>
      <Body>Se precisar conversar agora, o CVV atende pelo 188, de graça e a qualquer hora.</Body>
      <Button label="Ligar para o CVV (188)" onPress={() => Linking.openURL('tel:188')} />
    </Screen>
  );
}
