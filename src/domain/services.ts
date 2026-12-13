export type HealthService = {
  id: string;
  name: string;
  address: string;
  district: string;
  city: string;
  uf: string;
  /** Digits with area code, or '' when the registry has no usable number. */
  phone: string;
  lat: number;
  lon: number;
  /** CAPS AD: álcool e outras drogas. */
  ad: boolean;
  h24: boolean;
};

export type Point = { lat: number; lon: number };

const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line (haversine) distance in km. The route by road is longer. */
export function distanceKm(a: Point, b: Point): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

export type NearbyService = HealthService & { km: number };

/** Closest services first. With onlyAd, keeps only CAPS AD. */
export function nearestServices(
  services: readonly HealthService[],
  from: Point,
  options: { limit?: number; onlyAd?: boolean } = {},
): NearbyService[] {
  const { limit = 5, onlyAd = false } = options;
  return services
    .filter((s) => !onlyAd || s.ad)
    .map((s) => ({ ...s, km: distanceKm(from, s) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

/** Opens the phone's map app with directions; only the destination leaves the app, never the person's location. */
export function directionsLink(s: Pick<HealthService, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
}

export const FAR_KM = 50;
