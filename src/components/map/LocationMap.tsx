import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { cn } from '@/lib/cn';
import type { IssueCategory, IssueStatus, LatLng } from '@/lib/types';
import { CATEGORY_COLORS } from '@/components/issues/meta';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  category: IssueCategory;
  status: IssueStatus;
  label: string;
}

export interface LocationMapProps {
  center: LatLng;
  zoom?: number;
  markers?: MapMarker[];
  point?: LatLng | null;
  pointCategory?: IssueCategory;
  onPointChange?: (point: LatLng) => void;
  onMarkerClick?: (id: string) => void;
  /** Increment this to recenter the view on `point` (e.g. after GPS lock). */
  recenterToken?: number;
  className?: string;
  interactive?: boolean;
  ariaLabel?: string;
}

function pinIcon(color: string, active = false): L.DivIcon {
  return L.divIcon({
    className: 'cs-pin-wrapper',
    html: `<span class="cs-pin${active ? ' cs-pin--active' : ''}" style="--pin-color:${color}"></span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Thin, framework-free Leaflet wrapper. React 19 portals are avoided entirely
 * so the map stays stable across re-renders and strict-mode remounts.
 */
export function LocationMap({
  center,
  zoom = 15,
  markers = [],
  point = null,
  pointCategory,
  onPointChange,
  onMarkerClick,
  recenterToken = 0,
  className,
  interactive = false,
  ariaLabel = 'Map of the reported location',
}: LocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const pointMarkerRef = useRef<L.Marker | null>(null);
  const pointRef = useRef<LatLng | null>(point);
  const callbacksRef = useRef({ onPointChange, onMarkerClick });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onPointChange, onMarkerClick };
    pointRef.current = point;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (!callbacksRef.current.onPointChange) return;
      callbacksRef.current.onPointChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    });

    mapRef.current = map;
    markerLayerRef.current = markerLayer;
    setReady(true);

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.off();
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      pointMarkerRef.current = null;
    };
    // The map is intentionally created once; center changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Public markers (feed/detail).
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!ready || !layer) return;

    layer.clearLayers();
    for (const marker of markers) {
      const layerMarker = L.marker([marker.lat, marker.lng], {
        icon: pinIcon(CATEGORY_COLORS[marker.category], marker.id === 'active'),
        title: marker.label,
        keyboard: true,
      });

      layerMarker.bindTooltip(escapeHtml(marker.label), {
        direction: 'top',
        offset: [0, -26],
        opacity: 0.95,
      });

      layerMarker.on('click', () => {
        callbacksRef.current.onMarkerClick?.(marker.id);
      });

      layer.addLayer(layerMarker);
    }
  }, [markers, ready]);

  // The draggable "report here" pin.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    if (!point) {
      pointMarkerRef.current?.remove();
      pointMarkerRef.current = null;
      return;
    }

    if (!pointMarkerRef.current) {
      const marker = L.marker([point.lat, point.lng], {
        icon: pinIcon(pointCategory ? CATEGORY_COLORS[pointCategory] : '#0e7c6b', true),
        draggable: Boolean(onPointChange),
        keyboard: true,
        autoPan: true,
        title: 'Reported location — drag to adjust',
      });

      marker.on('dragend', () => {
        const position = marker.getLatLng();
        callbacksRef.current.onPointChange?.({ lat: position.lat, lng: position.lng });
      });

      marker.addTo(map);
      pointMarkerRef.current = marker;
    } else {
      pointMarkerRef.current.setLatLng([point.lat, point.lng]);
      pointMarkerRef.current.setIcon(
        pinIcon(pointCategory ? CATEGORY_COLORS[pointCategory] : '#0e7c6b', true),
      );
    }
  }, [point, pointCategory, onPointChange, ready]);

  // Recenter only when the caller asks (GPS lock, "reset view", etc.).
  useEffect(() => {
    const map = mapRef.current;
    const target = pointRef.current;
    if (!map || !target || recenterToken === 0) return;
    map.setView([target.lat, target.lng], Math.max(map.getZoom(), 16), { animate: true });
  }, [recenterToken]);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border-2 border-ink/20 bg-[#dfe8e3]',
        className,
      )}
    >
      <div
        ref={containerRef}
        className="size-full min-h-56"
        role="application"
        aria-label={ariaLabel}
        data-interactive={interactive ? 'true' : 'false'}
      />
      {!ready ? (
        <div className="absolute inset-0 grid place-items-center bg-[#dfe8e3] text-xs text-ink-soft">
          Loading map…
        </div>
      ) : null}
    </div>
  );
}
