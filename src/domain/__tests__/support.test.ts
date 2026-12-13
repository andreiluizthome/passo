import { describe, expect, it } from '@jest/globals';

import { contactError, formatPhone, normalizePhone, smsLink, whatsappLink } from '../contacts';
import { distanceKm, formatKm, nearestServices, type HealthService } from '../services';

describe('phones', () => {
  it('accepts numbers with area code in common formats', () => {
    expect(normalizePhone('(11) 91234-5678')).toBe('11912345678');
    expect(normalizePhone('+55 21 3333-4444')).toBe('2133334444');
    expect(normalizePhone('011 91234 5678')).toBe('11912345678');
  });

  it('rejects numbers without area code', () => {
    expect(normalizePhone('91234-5678')).toBeNull();
    expect(contactError('Ana', '1234')).not.toBeNull();
    expect(contactError('', '11912345678')).not.toBeNull();
    expect(contactError('Ana', '11912345678')).toBeNull();
  });

  it('formats and builds message links', () => {
    expect(formatPhone('11912345678')).toBe('(11) 91234-5678');
    expect(smsLink('11912345678', 'Oi, tudo bem?')).toBe('sms:11912345678?body=Oi%2C%20tudo%20bem%3F');
    expect(whatsappLink('11912345678', 'Oi')).toBe('https://wa.me/5511912345678?text=Oi');
  });
});

const service = (id: string, lat: number, lon: number, ad = false): HealthService => ({
  id,
  name: id,
  address: '',
  district: '',
  city: '',
  uf: '',
  phone: '',
  lat,
  lon,
  ad,
  h24: false,
});

describe('services', () => {
  it('measures distance between two capitals about right', () => {
    // São Paulo to Rio de Janeiro is about 360 km in a straight line.
    const km = distanceKm({ lat: -23.5505, lon: -46.6333 }, { lat: -22.9068, lon: -43.1729 });
    expect(km).toBeGreaterThan(340);
    expect(km).toBeLessThan(380);
  });

  it('sorts by distance and can keep only CAPS AD', () => {
    const list = [service('far', -23.9, -46.6), service('near', -23.56, -46.63), service('ad', -23.7, -46.6, true)];
    const here = { lat: -23.55, lon: -46.63 };
    expect(nearestServices(list, here).map((s) => s.id)).toEqual(['near', 'ad', 'far']);
    expect(nearestServices(list, here, { onlyAd: true }).map((s) => s.id)).toEqual(['ad']);
    expect(nearestServices(list, here, { limit: 1 })).toHaveLength(1);
  });

  it('formats distances for reading', () => {
    expect(formatKm(0.42)).toBe('400 m');
    expect(formatKm(3.26)).toBe('3,3 km');
    expect(formatKm(42.6)).toBe('43 km');
  });
});
