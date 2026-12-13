import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Body, Button, Card, ErrorText, Field, Screen, Section } from '@/components/ui';
import { exportAllData, importAllData } from '@/db/care';
import { SCHEMA_VERSION } from '@/db/schema';
import { BackupError, decryptBackup, encryptBackup, MIN_PASSWORD } from '@/domain/backup';
import { toLocalDate } from '@/domain/profile';
import { syncReminders } from '@/notifications';
import { useProfile } from '@/state/profile';

const RESTORE_ERRORS: Record<BackupError['reason'], string> = {
  'not-a-backup': 'Esse arquivo não é uma cópia do PASSO.',
  'wrong-password': 'Senha errada. Confira e tente de novo.',
  'too-new': 'Essa cópia foi feita numa versão mais nova do PASSO. Atualize o app primeiro.',
};

export default function Copia() {
  const db = useSQLiteContext();
  const { reload } = useProfile();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setError(null);
    setMessage(null);
    if (password.length < MIN_PASSWORD) return setError(`Use uma senha com pelo menos ${MIN_PASSWORD} caracteres.`);
    if (password !== confirm) return setError('As duas senhas não são iguais.');
    setBusy(true);
    const file = new File(Paths.cache, `passo-copia-${toLocalDate(new Date())}.passo`);
    try {
      const content = await encryptBackup(await exportAllData(db), password, { random: Crypto.getRandomBytes });
      if (file.exists) file.delete();
      file.create();
      file.write(content);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: 'Salvar cópia do PASSO' });
      setMessage('Cópia criada. Guarde o arquivo e a senha em lugares diferentes.');
      setPassword('');
      setConfirm('');
    } catch {
      setError('Não foi possível criar a cópia. Tente de novo.');
    } finally {
      try {
        if (file.exists) file.delete();
      } catch {}
      setBusy(false);
    }
  };

  const restore = async () => {
    setError(null);
    setMessage(null);
    if (!restorePassword) return setError('Digite a senha da cópia.');
    const picked = await File.pickFileAsync();
    if (picked.canceled) return;
    setBusy(true);
    try {
      const payload = await decryptBackup(await picked.result.text(), restorePassword, SCHEMA_VERSION);
      setBusy(false);
      Alert.alert('Trocar os dados deste celular pela cópia?', 'O que está no app agora será substituído.', [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            await importAllData(db, payload.tables);
            await reload();
            await syncReminders(db);
            setRestorePassword('');
            router.dismissTo('/');
          },
        },
      ]);
    } catch (e) {
      setError(e instanceof BackupError ? RESTORE_ERRORS[e.reason] : 'Não foi possível ler a cópia.');
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Body>
        Como nada fica na internet, trocar ou perder o celular apaga seus registros. A cópia de segurança é um arquivo
        protegido por senha que você guarda onde quiser (Google Drive, e-mail, pendrive).
      </Body>
      <Card>
        <Body>Sem a senha, ninguém abre a cópia, nem você. Anote a senha num lugar seguro.</Body>
      </Card>

      <Section title="Fazer uma cópia">
        <Field label="Senha da cópia" value={password} onChangeText={setPassword} secureTextEntry autoComplete="off" />
        <Field label="Repita a senha" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="off" />
        <Button label={busy ? 'Aguarde...' : 'Criar cópia'} onPress={create} disabled={busy} />
      </Section>

      <Section title="Restaurar uma cópia" hint="Use no celular novo. Escolha o arquivo .passo depois de digitar a senha.">
        <Field label="Senha da cópia" value={restorePassword} onChangeText={setRestorePassword} secureTextEntry autoComplete="off" />
        <Button label={busy ? 'Aguarde...' : 'Escolher arquivo e restaurar'} variant="secondary" onPress={restore} disabled={busy} />
      </Section>

      <ErrorText>{error}</ErrorText>
      {message ? <Body>{message}</Body> : null}
    </Screen>
  );
}
