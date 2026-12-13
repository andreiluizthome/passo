import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { Body, Button, Card, Chip, ErrorText, Field, Row, Screen, Section } from '@/components/ui';
import { addNote, deleteNote, listNotes, setNoteDiscussed } from '@/db/care';
import { listEntries } from '@/db/tracking';
import { formatDateBR } from '@/domain/dates';
import { toLocalDate } from '@/domain/profile';
import { addDays } from '@/domain/progress';
import { buildReportHtml, summarize, type Note } from '@/domain/report';
import { useProfile } from '@/state/profile';

export default function Anotacoes() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState('');
  const [withSummary, setWithSummary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => setNotes(await listNotes(db)), [db]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listNotes(db).then((n) => active && setNotes(n));
      return () => {
        active = false;
      };
    }, [db]),
  );

  const add = async () => {
    if (!text.trim()) return;
    await addNote(db, text);
    setText('');
    await reload();
  };

  const toggleDiscussed = async (n: Note) => {
    await setNoteDiscussed(db, n.id, !n.discussed);
    await reload();
  };

  const remove = (n: Note) => {
    Alert.alert('Apagar esta anotação?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => void deleteNote(db, n.id).then(reload) },
    ]);
  };

  const pending = notes.filter((n) => !n.discussed);
  const discussed = notes.filter((n) => n.discussed);

  const makePdf = async () => {
    if (!profile) return;
    setError(null);
    setBusy(true);
    let uri: string | null = null;
    try {
      const today = toLocalDate(new Date());
      const summary = withSummary ? summarize(await listEntries(db, addDays(today, -29))) : null;
      const html = buildReportHtml({ nickname: profile.nickname, today, notes: pending, summary });
      uri = (await Print.printToFileAsync({ html })).uri;
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Anotações para a consulta', UTI: 'com.adobe.pdf' });
    } catch {
      setError('Não foi possível gerar o PDF. Tente de novo.');
    } finally {
      // The PDF holds health data: it does not stay in the phone's temporary files.
      if (uri) {
        try {
          new File(uri).delete();
        } catch {}
      }
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Body secondary>
        Anote o que quer conversar na próxima consulta: dúvidas, efeitos dos remédios, situações difíceis. Só você vê. Você
        decide o que levar.
      </Body>

      <Field label="Nova anotação" value={text} onChangeText={setText} multiline maxLength={1000} />
      {text.trim() ? <Button label="Salvar anotação" onPress={add} /> : null}

      <Section title={`Para a próxima consulta (${pending.length})`}>
        {pending.length === 0 ? <Body secondary>Nada anotado ainda.</Body> : null}
        {pending.map((n) => (
          <Card key={n.id}>
            <Body>{n.text}</Body>
            <Body secondary>{formatDateBR(n.createdAt)}</Body>
            <Row>
              <Chip label="Já conversei" selected={false} onPress={() => toggleDiscussed(n)} />
              <Chip label="Apagar" selected={false} onPress={() => remove(n)} />
            </Row>
          </Card>
        ))}
      </Section>

      {pending.length > 0 ? (
        <Section title="Levar para a consulta" hint="O PDF é criado só quando você pede, e você escolhe com quem compartilhar.">
          <Chip label="Incluir resumo dos últimos 30 dias (humor, fissura, dias com uso)" selected={withSummary} onPress={() => setWithSummary(!withSummary)} />
          <Button label={busy ? 'Gerando...' : 'Gerar PDF'} onPress={makePdf} disabled={busy} />
          <ErrorText>{error}</ErrorText>
        </Section>
      ) : null}

      {discussed.length > 0 ? (
        <Section title="Já conversei">
          {discussed.map((n) => (
            <Card key={n.id}>
              <Body secondary>{n.text}</Body>
              <Row>
                <Chip label="Voltar para a lista" selected={false} onPress={() => toggleDiscussed(n)} />
                <Chip label="Apagar" selected={false} onPress={() => remove(n)} />
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
