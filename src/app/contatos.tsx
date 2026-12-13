import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

import { Body, Button, Card, ErrorText, Field, Screen, Section } from '@/components/ui';
import { addContact, deleteContact, getHelpMessage, listContacts, setHelpMessage } from '@/db/contacts';
import {
  contactError,
  formatPhone,
  INVITE_MESSAGE,
  MAX_CONTACTS,
  normalizePhone,
  whatsappLink,
  type Contact,
} from '@/domain/contacts';

export default function Contatos() {
  const db = useSQLiteContext();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState<{ name: string; phone: string } | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listContacts(db), getHelpMessage(db)]).then(([list, text]) => {
      if (!active) return;
      setContacts(list);
      setMessage(text);
    });
    return () => {
      active = false;
    };
  }, [db]);

  const reload = useCallback(async () => setContacts(await listContacts(db)), [db]);

  const add = async () => {
    const problem = contactError(name, phone);
    if (problem) return setError(problem);
    try {
      await addContact(db, name, phone);
      setJustAdded({ name: name.trim(), phone: normalizePhone(phone) ?? '' });
      setName('');
      setPhone('');
      setError(null);
      await reload();
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
    }
  };

  const remove = (c: Contact) => {
    Alert.alert(`Remover ${c.name}?`, 'A pessoa não será avisada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => void deleteContact(db, c.id).then(reload),
      },
    ]);
  };

  const saveMessage = async () => {
    await setHelpMessage(db, message);
    setMessage(await getHelpMessage(db));
    setSavedMessage(true);
  };

  return (
    <Screen>
      <Body secondary>
        Família, amigos ou padrinho de grupo. O PASSO guarda só o nome e o telefone, neste celular, e nunca entra em
        contato com ninguém sozinho.
      </Body>

      <Section title={`Pessoas de confiança (${contacts.length} de ${MAX_CONTACTS})`}>
        {contacts.map((c) => (
          <Card key={c.id}>
            <Body>{c.name}</Body>
            <Body secondary>{formatPhone(c.phone)}</Body>
            <Button label="Remover" variant="secondary" onPress={() => remove(c)} />
          </Card>
        ))}

        {justAdded ? (
          <Card>
            <Body>Que tal avisar {justAdded.name} que você escolheu essa pessoa como apoio?</Body>
            <Button
              label="Avisar pelo WhatsApp"
              variant="secondary"
              onPress={() => Linking.openURL(whatsappLink(justAdded.phone, INVITE_MESSAGE)).catch(() => undefined)}
            />
            <Button label="Agora não" variant="secondary" onPress={() => setJustAdded(null)} />
          </Card>
        ) : null}

        {contacts.length < MAX_CONTACTS ? (
          <>
            <Field label="Nome" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" />
            <Field
              label="Telefone com DDD"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="(11) 91234-5678"
              maxLength={20}
            />
            <ErrorText>{error}</ErrorText>
            <Button label="Adicionar pessoa" onPress={add} />
          </>
        ) : null}
      </Section>

      <Section title="Mensagem pronta" hint="Enviada pelo WhatsApp ou SMS quando você tocar no botão de crise.">
        <Field
          label="Mensagem"
          value={message}
          onChangeText={(t) => {
            setMessage(t);
            setSavedMessage(false);
          }}
          multiline
          maxLength={300}
        />
        <Button label={savedMessage ? 'Mensagem salva' : 'Salvar mensagem'} variant="secondary" onPress={saveMessage} />
      </Section>
    </Screen>
  );
}
