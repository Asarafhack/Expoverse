import type { Booth, ExpoEvent, Facility, MeterBounds } from '../types/expo';

/**
 * Real-world anchored meter <-> GeoJSON coordinate converter.
 * Anchors the Fut-Bix hall (0, 0) to a real convention/commercial coordinate
 * so zooming out reveals surrounding ESRI satellite imagery & OSM streets.
 */
export const ORIGIN_LNG = 77.3411;
export const ORIGIN_LAT = 11.1085;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LNG = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

export function metersToLngLat(x: number, y: number): [number, number] {
  return [
    ORIGIN_LNG + x / METERS_PER_DEG_LNG,
    ORIGIN_LAT + y / METERS_PER_DEG_LAT,
  ];
}

export function lngLatToMeters(lng: number, lat: number): { x: number; y: number } {
  return {
    x: (lng - ORIGIN_LNG) * METERS_PER_DEG_LNG,
    y: (lat - ORIGIN_LAT) * METERS_PER_DEG_LAT,
  };
}

export function boundsToPolygonRing(b: MeterBounds): Array<[number, number]> {
  return [
    metersToLngLat(b.minX, b.minY),
    metersToLngLat(b.maxX, b.minY),
    metersToLngLat(b.maxX, b.maxY),
    metersToLngLat(b.minX, b.maxY),
    metersToLngLat(b.minX, b.minY),
  ];
}

export function hallFloorToGeoJSON(width: number, depth: number) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { kind: 'hall-floor' },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [boundsToPolygonRing({ minX: 0, minY: 0, maxX: width, maxY: depth })],
        },
      },
    ],
  };
}

export function aislesToGeoJSON(event: ExpoEvent) {
  const w = event.hallWidthMeters;
  const d = event.hallDepthMeters;
  const corridors: Array<{ name: string; bounds: MeterBounds }> = [
    { name: 'Central Boulevard', bounds: { minX: 47, minY: 2, maxX: 53, maxY: d - 2 } },
    { name: 'Aisle 1 (South)', bounds: { minX: 4, minY: 13, maxX: w - 4, maxY: 17 } },
    { name: 'Aisle 2 (Central)', bounds: { minX: 4, minY: 28, maxX: w - 4, maxY: 32 } },
    { name: 'Aisle 3 (North)', bounds: { minX: 4, minY: 43, maxX: w - 4, maxY: 47 } },
    { name: 'Registration Promenade', bounds: { minX: 4, minY: 2, maxX: w - 4, maxY: 6 } },
  ];

  return {
    type: 'FeatureCollection' as const,
    features: corridors.map((c, idx) => ({
      type: 'Feature' as const,
      id: idx + 1,
      properties: { name: c.name },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [boundsToPolygonRing(c.bounds)],
      },
    })),
  };
}

export function boothsToGeoJSON(
  booths: Booth[],
  selectedBoothId: string | null,
  highlightedIds: Set<string> | null
) {
  return {
    type: 'FeatureCollection' as const,
    features: booths.map((b, idx) => {
      const isSelected = b.id === selectedBoothId;
      const isHighlighted = highlightedIds ? highlightedIds.has(b.id) : true;
      return {
        type: 'Feature' as const,
        id: idx + 100,
        properties: {
          id: b.id,
          companyName: b.companyName,
          category: b.category,
          tier: b.tier,
          status: b.status,
          height: isSelected ? b.heightMeters + 1.2 : b.heightMeters,
          base: 0,
          color: isSelected
            ? '#22d3ee'
            : isHighlighted
              ? b.accentColor
              : '#334155',
          label: b.id,
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [boundsToPolygonRing(b.bounds)],
        },
      };
    }),
  };
}

export function boothLabelsToGeoJSON(booths: Booth[]) {
  return {
    type: 'FeatureCollection' as const,
    features: booths.map((b) => ({
      type: 'Feature' as const,
      properties: {
        id: b.id,
        title: b.id,
        subtitle: b.companyName,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: metersToLngLat(
          (b.bounds.minX + b.bounds.maxX) / 2,
          (b.bounds.minY + b.bounds.maxY) / 2
        ),
      },
    })),
  };
}

export function radiusRingsToGeoJSON(
  centerX: number,
  centerY: number,
  radiiMeters: number[] = [25, 50, 100, 250]
) {
  const ringFeatures = radiiMeters.map((r) => {
    const coords: Array<[number, number]> = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * Math.PI * 2;
      coords.push(metersToLngLat(centerX + r * Math.cos(theta), centerY + r * Math.sin(theta)));
    }
    return {
      type: 'Feature' as const,
      properties: { radius: r, label: `${r}m` },
      geometry: {
        type: 'LineString' as const,
        coordinates: coords,
      },
    };
  });

  const labelFeatures = radiiMeters.map((r) => ({
    type: 'Feature' as const,
    properties: { label: `${r}m` },
    geometry: {
      type: 'Point' as const,
      coordinates: metersToLngLat(centerX, centerY + r),
    },
  }));

  return {
    rings: { type: 'FeatureCollection' as const, features: ringFeatures },
    labels: { type: 'FeatureCollection' as const, features: labelFeatures },
  };
}

export function facilitiesToGeoJSON(facilities: Facility[]) {
  return {
    type: 'FeatureCollection' as const,
    features: facilities.map((f) => ({
      type: 'Feature' as const,
      properties: {
        id: f.id,
        name: f.name,
        type: f.type,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: metersToLngLat(f.x, f.y),
      },
    })),
  };
}
