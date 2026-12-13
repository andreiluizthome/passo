import * as Location from 'expo-location';
import { useMemo, useState } from 'react';
import { Linking } from 'react-native';

import { Body, Button, Card, Chip, ErrorText, Row, Screen, Section } from '@/components/ui';
import capsData from '@/data/caps.json';
import { callLink, formatPhone } from '@/domain/contacts';
import { directionsLink, FAR_KM, formatKm, nearestServices, type HealthService, type Point } from '@/domain/services';

const SERVICES = capsData.services as HealthService[];
const [year, month] = capsData.generatedOn.split('-');

export default function Caps() {
  const [point, setPoint] = useState<Point | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onlyAd, setOnlyAd] = useState(false);

  const results = useMemo(() => (point ? nearestServices(SERVICES, point, { onlyAd }) : []), [point, onlyAd]);

  const locate = async () => {
    setError(null);
    setLoading(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setError('Sem a localização não dá para calcular a distância. Você pode permitir nas configurações do celular.');
        return;
      }
      const position =
        (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      setPoint({ lat: position.coords.latitude, lon: position.coords.longitude });
    } catch {
      setError('Não foi possível achar sua localização. Confira se o GPS está ligado e tente de novo.');
    } finally {
      setLoading(false);
    }
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <Screen>
      <Body>
        O CAPS (Centro de Atenção Psicossocial) atende pelo SUS, de graça. O CAPS AD é o especializado em álcool e outras
        drogas. Em geral não precisa de encaminhamento: é só ir.
      </Body>
      <Body secondary>Sua localização é usada só neste celular e não é enviada para ninguém.</Body>

      <Button label={loading ? 'Procurando...' : point ? 'Procurar de novo' : 'Achar o CAPS mais perto'} onPress={locate} disabled={loading} />
      <ErrorText>{error}</ErrorText>

      {point ? (
        <Row>
          <Chip label="Todos os CAPS" selected={!onlyAd} onPress={() => setOnlyAd(false)} />
          <Chip label="Só CAPS AD" selected={onlyAd} onPress={() => setOnlyAd(true)} />
        </Row>
      ) : null}

      {results.length > 0 && results[0].km > FAR_KM ? (
        <Card>
          <Body>
            O CAPS mais perto fica a {formatKm(results[0].km)}. Procure também a Unidade Básica de Saúde (posto de saúde) da
            sua cidade: ela pode atender e orientar.
          </Body>
        </Card>
      ) : null}

      {results.length > 0 ? (
        <Section title="Mais perto de você">
          {results.map((s) => (
            <Card key={s.id}>
              <Body>{s.name}</Body>
              <Body secondary>
                {s.ad ? 'CAPS AD · ' : ''}
                {s.h24 ? 'Aberto 24 horas · ' : ''}
                {formatKm(s.km)} em linha reta
              </Body>
              <Body secondary>
                {[s.address, s.district, s.city && `${s.city}/${s.uf}`].filter(Boolean).join(' · ')}
              </Body>
              <Button label="Ver o caminho" variant="secondary" onPress={() => open(directionsLink(s))} />
              {s.phone ? (
                <Button label={`Ligar: ${formatPhone(s.phone)}`} variant="secondary" onPress={() => open(callLink(s.phone))} />
              ) : null}
            </Card>
          ))}
        </Section>
      ) : null}

      <Body secondary>
        Lista do Cadastro Nacional de Estabelecimentos de Saúde (CNES), do Ministério da Saúde, de {month}/{year}. Endereços e
        telefones podem ter mudado: se puder, ligue antes.
      </Body>
    </Screen>
  );
}
