import { useCallback, useEffect, useRef, useState } from 'react';
import type { LatLng } from '@/lib/types';

export type GeoStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable';

interface GeoState {
  status: GeoStatus;
  point: LatLng | null;
  error: string | null;
  request: () => Promise<LatLng | null>;
  reset: () => void;
}

function describeError(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Location permission was denied. Drag the pin on the map to set the exact spot.';
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'GPS is unavailable right now. Drag the pin to set the location manually.';
  }
  return 'Location took too long. Drag the pin to set the location manually.';
}

/** Browser GPS with an honest failure state — never blocks reporting. */
export function useGeolocation(): GeoState {
  const [status, setStatus] = useState<GeoStatus>('idle');
  const [point, setPoint] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const request = useCallback(async (): Promise<LatLng | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('This browser has no GPS support. Drag the pin on the map instead.');
      return null;
    }

    setStatus('locating');
    setError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          if (mounted.current) {
            setPoint(next);
            setStatus('ready');
            setError(null);
          }
          resolve(next);
        },
        (geoError) => {
          if (mounted.current) {
            setStatus(geoError.code === geoError.PERMISSION_DENIED ? 'denied' : 'unavailable');
            setError(describeError(geoError));
          }
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 12_000,
          maximumAge: 45_000,
        },
      );
    });
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setPoint(null);
    setError(null);
  }, []);

  return { status, point, error, request, reset };
}
