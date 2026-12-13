import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { Body, Button, Card, Row, Screen, Section, Title } from '@/components/ui';
import { getHelpMessage, listContacts } from '@/db/contacts';
import { callLink, formatPhone, smsLink, whatsappLink, type Contact } from '@/domain/contacts';
import { CVV_PHONE } from '@/domain/plan';

const CVV_CHAT = 'https://cvv.org.br/';

export default function Crise() {
  const db = useSQLiteContext();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([listContacts(db), getHelpMessage(db)]).then(([list, text]) => {
        if (!active) return;
        setContacts(list);
        setMessage(text);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const open = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <Screen>
      <Title>Você não está sozinho</Title>
      <Body>Respire devagar. Escolha com quem falar agora.</Body>

      <Card>
        <Body>CVV: apoio emocional de graça, 24 horas por dia.</Body>
        <Button label="Ligar para o CVV (188)" onPress={() => open(callLink(CVV_PHONE))} />
        <Button label="Conversar pelo chat do CVV" variant="secondary" onPress={() => open(CVV_CHAT)} />
      </Card>

      <Section title="Minhas pessoas de confiança">
        {contacts.length === 0 ? (
          <Body secondary>Você ainda não escolheu ninguém. Pode adicionar até 3 pessoas.</Body>
        ) : null}
        {contacts.map((c) => (
          <Card key={c.id}>
            <Body>{c.name}</Body>
            <Body secondary>{formatPhone(c.phone)}</Body>
            <Button label={`Ligar para ${c.name}`} onPress={() => open(callLink(c.phone))} />
            <Row>
              <Button label="WhatsApp" variant="secondary" onPress={() => open(whatsappLink(c.phone, message))} />
              <Button label="SMS" variant="secondary" onPress={() => open(smsLink(c.phone, message))} />
            </Row>
          </Card>
        ))}
        <Body secondary>Mensagem pronta: “{message}”</Body>
        <Button label="Escolher pessoas e mensagem" variant="secondary" onPress={() => router.push('/contatos')} />
      </Section>

      <Button label="Achar um CAPS perto de mim" variant="secondary" onPress={() => router.push('/caps')} />
    </Screen>
  );
}
