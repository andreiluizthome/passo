import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Body, Button, Card, ErrorText, Screen } from '@/components/ui';
import { getSetting, setSetting } from '@/db/repository';
import { useAppLock } from '@/state/app-lock';
import { useProfile } from '@/state/profile';

export default function Configuracoes() {
  const lock = useAppLock();
  const { eraseEverything } = useProfile();
  const [message, setMessage] = useState<string | null>(null);
  const db = useSQLiteContext();
  const [hideCounter, setHideCounter] = useState(false);

  useEffect(() => {
    getSetting(db, 'hide_counter').then((v) => setHideCounter(v === '1'));
  }, [db]);

  const toggleCounter = async () => {
    await setSetting(db, 'hide_counter', hideCounter ? '0' : '1');
    setHideCounter(!hideCounter);
  };

  const toggleLock = async () => {
    setMessage(null);
    if (lock.enabled) return lock.disable();
    const result = await lock.enable();
    if (!result.ok) setMessage(result.reason);
  };

  const confirmErase = () => {
    Alert.alert(
      'Apagar todos os dados?',
      'Tudo o que você registrou neste celular será apagado. Isso não pode ser desfeito.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Apagar tudo', style: 'destructive', onPress: () => void eraseEverything().then(lock.disable) },
      ],
    );
  };

  return (
    <Screen>
      <Card>
        <Body>Proteger o app</Body>
        <Body secondary>
          Pede a senha, o padrão ou a digital do celular para abrir o PASSO. Bom para quem divide o aparelho.
        </Body>
        <Button label={lock.enabled ? 'Desligar proteção' : 'Ligar proteção'} variant="secondary" onPress={toggleLock} />
        <ErrorText>{message}</ErrorText>
      </Card>
      <Card>
        <Body>Contador de dias</Body>
        <Body secondary>Se preferir não ver a contagem todo dia, esconda da tela inicial. Nada é apagado.</Body>
        <Button
          label={hideCounter ? 'Mostrar contador' : 'Esconder contador'}
          variant="secondary"
          onPress={toggleCounter}
        />
      </Card>
      <Card>
        <Body>Seus dados</Body>
        <Body secondary>Ficam só neste celular, protegidos. O PASSO não envia nada para a internet.</Body>
        <Button label="Cópia de segurança" variant="secondary" onPress={() => router.push('/copia')} />
        <Button label="Apagar todos os dados" variant="danger" onPress={confirmErase} />
      </Card>
    </Screen>
  );
}
