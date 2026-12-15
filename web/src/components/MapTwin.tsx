import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { Booth, ComputedRoute, ExpoEvent, Facility } from '../types/expo';
import {
  aislesToGeoJSON,
  boothLabelsToGeoJSON,
  boothsToGeoJSON,
  hallFloorToGeoJSON,
  metersToLngLat,
  radiusRingsToGeoJSON,
} from '../engine/mapProjection';

export interface LiveUserPose {
  x: number;
  y: number;
  bearing: number;
  followCamera: boolean;
}

interface MapTwinProps {
  event: ExpoEvent;
  selectedBoothId: string | null;
  highlightedBoothIds: Set<string> | null;
  route: ComputedRoute | null;
  is3D: boolean;
  liveUserPose: LiveUserPose | null;
  cameraCommand:
    | { type: 'flyToBooth'; booth: Booth; ts: number }
    | { type: 'recenter'; ts: number }
    | { type: 'zoom'; delta: number; ts: number }
    | null;
  onSelectBooth: (booth: Booth) => void;
  onSelectFacility: (facility: Facility) => void;
}

const FACILITY_ICONS: Record<Facility['type'], { badge: string; color: string }> = {
  entrance: { badge: 'IN', color: '#22d3ee' },
  stage: { badge: 'STG', color: '#a855f7' },
  food: { badge: 'CAFÉ', color: '#f59e0b' },
  restroom: { badge: 'WC', color: '#38bdf8' },
  medical: { badge: 'HELP', color: '#f43f5e' },
};

export function MapTwin({
  event,
  selectedBoothId,
  highlightedBoothIds,
  route,
  is3D,
  liveUserPose,
  cameraCommand,
  onSelectBooth,
  onSelectFacility,
}: MapTwinProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userArrowElRef = useRef<HTMLDivElement | null>(null);
  const onSelectBoothRef = useRef(onSelectBooth);
  const onSelectFacilityRef = useRef(onSelectFacility);
  const boothsRef = useRef(event.booths);

  onSelectBoothRef.current = onSelectBooth;
  onSelectFacilityRef.current = onSelectFacility;
  boothsRef.current = event.booths;

  // Initialize MapLibre GL with ESRI Satellite + OSM Streets + Radius Rings
  useEffect(() => {
    if (!containerRef.current) return;

    const center = metersToLngLat(event.hallWidthMeters / 2, event.hallDepthMeters / 2);

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        light: {
          anchor: 'viewport',
          color: '#ffffff',
          intensity: 0.65,
          position: [1.5, 180, 45],
        },
        sources: {
          'esri-satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 19,
          },
          'osm-streets': {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
          },
        },
        layers: [
          {
            id: 'satellite-base',
            type: 'raster',
            source: 'esri-satellite',
          },
          {
            id: 'osm-overlay',
            type: 'raster',
            source: 'osm-streets',
            paint: {
              'raster-opacity': 0.28,
            },
          },
        ],
      },
      center,
      zoom: 18.6,
      pitch: is3D ? 52 : 0,
      bearing: is3D ? -20 : 0,
      maxPitch: 72,
      minZoom: 14,
      maxZoom: 22.5,
    });

    mapRef.current = map;

    map.on('load', () => {
      // Hall Floor
      map.addSource('hall-floor', {
        type: 'geojson',
        data: hallFloorToGeoJSON(event.hallWidthMeters, event.hallDepthMeters),
      });
      map.addLayer({
        id: 'hall-floor-fill',
        type: 'fill',
        source: 'hall-floor',
        paint: {
          'fill-color': '#0f172a',
          'fill-opacity': 0.88,
        },
      });
      map.addLayer({
        id: 'hall-floor-outline',
        type: 'line',
        source: 'hall-floor',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 2.5,
        },
      });

      // Walkable Aisles
      map.addSource('aisles', {
        type: 'geojson',
        data: aislesToGeoJSON(event),
      });
      map.addLayer({
        id: 'aisles-fill',
        type: 'fill',
        source: 'aisles',
        paint: {
          'fill-color': '#1e293b',
          'fill-opacity': 0.9,
        },
      });

      // Dynamic Zoom Radius Rings (25m, 50m, 100m, 250m)
      const initialRings = radiusRingsToGeoJSON(event.entrance.x, event.entrance.y);
      map.addSource('radius-rings', { type: 'geojson', data: initialRings.rings });
      map.addSource('radius-labels', { type: 'geojson', data: initialRings.labels });
      map.addLayer({
        id: 'radius-rings-line',
        type: 'line',
        source: 'radius-rings',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 1.5,
          'line-dasharray': [3, 3],
          'line-opacity': 0.65,
        },
      });
      map.addLayer({
        id: 'radius-rings-label',
        type: 'symbol',
        source: 'radius-labels',
        layout: {
          'text-field': ['get', 'label'],
          'text-size': 11,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#38bdf8',
          'text-halo-color': '#020617',
          'text-halo-width': 1.5,
        },
      });

      // 3D Extruded Booths
      map.addSource('booths', {
        type: 'geojson',
        data: boothsToGeoJSON(boothsRef.current, null, null),
      });
      map.addLayer({
        id: 'booths-3d',
        type: 'fill-extrusion',
        source: 'booths',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-opacity': 0.92,
        },
      });
      map.addLayer({
        id: 'booths-outline',
        type: 'line',
        source: 'booths',
        paint: {
          'line-color': '#e2e8f0',
          'line-width': 1.2,
          'line-opacity': 0.6,
        },
      });

      map.addSource('booth-labels', {
        type: 'geojson',
        data: boothLabelsToGeoJSON(boothsRef.current),
      });
      map.addLayer({
        id: 'booths-labels',
        type: 'symbol',
        source: 'booth-labels',
        layout: {
          'text-field': ['get', 'title'],
          'text-size': 11,
          'text-anchor': 'center',
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': '#020617',
          'text-halo-width': 1.5,
        },
      });

      // Route Glow + Core Line
      map.addSource('active-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'route-glow',
        type: 'line',
        source: 'active-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#22d3ee',
          'line-width': 10,
          'line-opacity': 0.3,
        },
      });
      map.addLayer({
        id: 'route-core',
        type: 'line',
        source: 'active-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 4,
          'line-dasharray': [1.5, 1.5],
        },
      });

      map.addSource('route-stops', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'route-stops-circle',
        type: 'circle',
        source: 'route-stops',
        paint: {
          'circle-radius': 6,
          'circle-color': '#22d3ee',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#020617',
        },
      });

      map.on('click', 'booths-3d', (e) => {
        const feature = e.features?.[0];
        const id = feature?.properties?.id as string | undefined;
        if (!id) return;
        const found = boothsRef.current.find((b) => b.id === id);
        if (found) onSelectBoothRef.current(found);
      });

      map.on('mouseenter', 'booths-3d', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'booths-3d', () => {
        map.getCanvas().style.cursor = '';
      });

      for (const fac of event.facilities) {
        const meta = FACILITY_ICONS[fac.type];
        const el = document.createElement('button');
        el.type = 'button';
        el.title = fac.name;
        el.className =
          'px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider shadow-lg border border-slate-900/80 transition-transform hover:scale-110 cursor-pointer';
        el.style.backgroundColor = meta.color;
        el.style.color = '#020617';
        el.textContent = meta.badge;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onSelectFacilityRef.current(fac);
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(metersToLngLat(fac.x, fac.y))
          .addTo(map);
        markersRef.current.push(marker);
      }
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [event.hallWidthMeters, event.hallDepthMeters, event.facilities, event.entrance.x, event.entrance.y, is3D]);

  // Sync booth colors, selection height, and highlights
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('booths') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(boothsToGeoJSON(event.booths, selectedBoothId, highlightedBoothIds));
    }
  }, [event.booths, selectedBoothId, highlightedBoothIds]);

  // Sync active route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const routeSrc = map.getSource('active-route') as maplibregl.GeoJSONSource | undefined;
    const stopsSrc = map.getSource('route-stops') as maplibregl.GeoJSONSource | undefined;
    if (!routeSrc || !stopsSrc) return;

    if (!route || route.coordinates.length < 2) {
      routeSrc.setData({ type: 'FeatureCollection', features: [] });
      stopsSrc.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    routeSrc.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: route.coordinates },
        },
      ],
    });

    stopsSrc.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { kind: 'start' },
          geometry: { type: 'Point', coordinates: route.coordinates[0] },
        },
        {
          type: 'Feature',
          properties: { kind: 'end' },
          geometry: { type: 'Point', coordinates: route.coordinates[route.coordinates.length - 1] },
        },
      ],
    });
  }, [route]);

  // Sync Live User Puck, Dynamic Radius Rings & Follow Camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const ringCenterX = liveUserPose ? liveUserPose.x : event.entrance.x;
    const ringCenterY = liveUserPose ? liveUserPose.y : event.entrance.y;
    const ringSrc = map.getSource('radius-rings') as maplibregl.GeoJSONSource | undefined;
    const labelSrc = map.getSource('radius-labels') as maplibregl.GeoJSONSource | undefined;
    if (ringSrc && labelSrc) {
      const updated = radiusRingsToGeoJSON(ringCenterX, ringCenterY);
      ringSrc.setData(updated.rings);
      labelSrc.setData(updated.labels);
    }

    if (!liveUserPose) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      userArrowElRef.current = null;
      return;
    }

    const lngLat = metersToLngLat(liveUserPose.x, liveUserPose.y);

    if (!userMarkerRef.current) {
      const wrapper = document.createElement('div');
      wrapper.className = 'relative flex items-center justify-center w-9 h-9 pointer-events-none';

      const pulse = document.createElement('div');
      pulse.className = 'absolute w-8 h-8 rounded-full bg-sky-400/35 animate-ping';

      const arrow = document.createElement('div');
      arrow.className =
        'relative w-6 h-6 rounded-full bg-sky-500 border-2 border-white shadow-lg shadow-sky-500/50 flex items-center justify-center';
      arrow.innerHTML =
        '<svg viewBox="0 0 24 24" class="w-3.5 h-3.5 fill-white"><path d="M12 2L19 20L12 16L5 20L12 2Z"/></svg>';

      wrapper.appendChild(pulse);
      wrapper.appendChild(arrow);
      userArrowElRef.current = arrow;

      userMarkerRef.current = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
        .setLngLat(lngLat)
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat(lngLat);
    }

    if (userArrowElRef.current) {
      const mapBearing = map.getBearing();
      userArrowElRef.current.style.transform = `rotate(${liveUserPose.bearing - mapBearing}deg)`;
    }

    if (liveUserPose.followCamera) {
      map.easeTo({
        center: lngLat,
        bearing: liveUserPose.bearing,
        pitch: is3D ? 55 : 0,
        zoom: 19.8,
        duration: 120,
      });
    }
  }, [liveUserPose, is3D, event.entrance.x, event.entrance.y]);

  // Camera Commands (flyToBooth, recenter, zoom)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraCommand) return;

    if (cameraCommand.type === 'flyToBooth') {
      const b = cameraCommand.booth;
      const cx = (b.bounds.minX + b.bounds.maxX) / 2;
      const cy = (b.bounds.minY + b.bounds.maxY) / 2;
      map.flyTo({ center: metersToLngLat(cx, cy), zoom: 20.4, duration: 650 });
    } else if (cameraCommand.type === 'recenter') {
      map.flyTo({
        center: metersToLngLat(event.hallWidthMeters / 2, event.hallDepthMeters / 2),
        zoom: 18.6,
        pitch: is3D ? 52 : 0,
        bearing: is3D ? -20 : 0,
        duration: 650,
      });
    } else if (cameraCommand.type === 'zoom') {
      map.zoomTo(map.getZoom() + cameraCommand.delta, { duration: 250 });
    }
  }, [cameraCommand, event.hallWidthMeters, event.hallDepthMeters, is3D]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative"
      aria-label="ExpoVerse Satellite and Street Map"
    />
  );
}
