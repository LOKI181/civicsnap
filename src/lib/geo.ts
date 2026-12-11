import type { Issue, IssueCategory, LatLng } from './types';

const EARTH_RADIUS_METERS = 6_371_000;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Great-circle distance between two WGS84 points, in metres. */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isWithinRadius(a: LatLng, b: LatLng, radiusMeters: number): boolean {
  return haversineMeters(a, b) <= radiusMeters;
}

export interface NearbyIssue {
  issue: Issue;
  distanceMeters: number;
}

/**
 * Duplicate candidates: active (not resolved), same category, inside radius.
 * Category matching is intentional — the deck calls for proximity + category.
 */
export function findNearbyIssues(
  issues: Issue[],
  point: LatLng,
  category: IssueCategory | null,
  radiusMeters = 50,
): NearbyIssue[] {
  return issues
    .filter((issue) => issue.status !== 'Resolved')
    .filter((issue) => (category ? issue.category === category : true))
    .map((issue) => ({
      issue,
      distanceMeters: haversineMeters(point, {
        lat: issue.latitude,
        lng: issue.longitude,
      }),
    }))
    .filter(({ distanceMeters }) => distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(1, Math.round(meters))} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Optional convenience: reverse-geocode with OpenStreetMap Nominatim.
 * Low-volume usage only; production deployments should cache results and
 * respect the Nominatim usage policy.
 */
export async function reverseGeocode(
  point: LatLng,
  signal?: AbortSignal,
): Promise<string | null> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('lat', point.lat.toFixed(6));
  url.searchParams.set('lon', point.lng.toFixed(6));
  url.searchParams.set('zoom', '18');
  url.searchParams.set('accept-language', 'en');

  try {
    const response = await fetch(url.toString(), {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { display_name?: string };
    return payload.display_name?.trim() || null;
  } catch {
    return null;
  }
}
