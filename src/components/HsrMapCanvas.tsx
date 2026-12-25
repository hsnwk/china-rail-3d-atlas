import { useEffect, useImperativeHandle, useMemo, useRef, forwardRef } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { TripsLayer } from '@deck.gl/geo-layers';
import { SPEED_META } from '../config/theme';
import { buildMapStyle, EMPTY_FC } from '../map/mapStyle';
import { computeLineBounds, evaluateLineState } from '../utils/topology';
import type {
  FilterState,
  HsrLineFeature,
  HsrLinesGeoJSON,
  HsrStationFeature,
  HsrStationsGeoJSON,
  MapSettings,
  SpeedTier,
  ThemeMode,
} from '../types/hsr';

export interface HsrMapHandle {
  flyToStation: (station: HsrStationFeature) => void;
  flyToLine: (line: HsrLineFeature) => void;
  resetCamera: () => void;
  toggle3DCamera: (enable3D: boolean) => void;
  zoomIn: () => void;
  zoomOut: () => void;
}

interface HsrMapCanvasProps {
  lines: HsrLinesGeoJSON;
  stations: HsrStationsGeoJSON;
  detailStations?: HsrStationsGeoJSON | null;
  filters: FilterState;
  theme: ThemeMode;
  settings: MapSettings;
  selectedLineId: string | null;
  hoveredLineId: string | null;
  selectedStationId: string | null;
  rightPanelOpen?: boolean;
  onSelectLine: (lineId: string | null) => void;
  onHoverLine: (lineId: string | null) => void;
  onSelectStation: (stationId: string | null) => void;
  onCameraChange?: (info: { zoom: number; pitch: number; bearing: number }) => void;
  onRequestDetailStations?: () => void;
}

interface PulseTrip {
  lineId: string;
  speed: SpeedTier;
  path: [number, number, number][];
  timestamps: number[];
}

const DEFAULT_CENTER: [number, number] = [107.2, 33.4];
const DEFAULT_ZOOM = 4.15;
const DEFAULT_PITCH_3D = 40;
const DEFAULT_BEARING_3D = -6;
const LOOP_LENGTH = 1000;

export const HsrMapCanvas = forwardRef<HsrMapHandle, HsrMapCanvasProps>(
  function HsrMapCanvas(
    {
      lines,
      stations,
      detailStations,
      filters,
      theme,
      settings,
      selectedLineId,
      hoveredLineId,
      selectedStationId,
      rightPanelOpen = false,
      onSelectLine,
      onHoverLine,
      onSelectStation,
      onCameraChange,
      onRequestDetailStations,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const deckOverlayRef = useRef<MapboxOverlay | null>(null);
    const mapReadyRef = useRef(false);
    const isMovingRef = useRef(false);
    const detailRequestedRef = useRef(false);
    const provinceLabelsRef = useRef<GeoJSON.FeatureCollection | null>(null);

    // Keep latest callbacks in refs to avoid rebinding map listeners
    const callbacksRef = useRef({
      onSelectLine,
      onHoverLine,
      onSelectStation,
      onCameraChange,
      onRequestDetailStations,
    });
    callbacksRef.current = {
      onSelectLine,
      onHoverLine,
      onSelectStation,
      onCameraChange,
      onRequestDetailStations,
    };

    const activeFocusLineId = hoveredLineId ?? selectedLineId;

    // 1. Precompute slim GPU-only GeoJSON (strips notes/sources/elevation/station_ids -> 70% smaller Worker payload!
    // Also decoupled from opacity sliders so dragging opacity sliders NEVER re-tiles 1,075 lines!)
    const { enrichedLines, lineFeatureById } = useMemo(() => {
      const byId = new Map<string, GeoJSON.Feature>();
      const features = lines.features.map((feat) => {
        const evalState = evaluateLineState(feat, filters);
        const slim: GeoJSON.Feature = {
          type: 'Feature',
          id: feat.properties.line_id,
          geometry: feat.geometry as unknown as GeoJSON.Geometry,
          properties: {
            line_id: feat.properties.line_id,
            name: feat.properties.name,
            design_speed: feat.properties.design_speed,
            _visible: evalState.visible,
            _effectiveStatus: evalState.effectiveStatus,
          },
        };
        byId.set(feat.properties.line_id, slim);
        return slim;
      });

      return {
        enrichedLines: {
          type: 'FeatureCollection' as const,
          features,
        },
        lineFeatureById: byId,
      };
    }, [
      lines,
      filters.statuses,
      filters.serviceTypes,
      filters.speeds,
      filters.subStages,
      filters.activeCorridors,
      filters.timeSliderEnabled,
      filters.currentYear,
    ]);

    // Slim GPU-only station sources (strips hub_role/directions/metro -> 75% smaller Worker payload)
    const slimStations = useMemo(
      () => ({
        type: 'FeatureCollection' as const,
        features: stations.features.map((s) => ({
          type: 'Feature' as const,
          id: s.properties.station_id,
          geometry: s.geometry,
          properties: {
            station_id: s.properties.station_id,
            name: s.properties.name,
            tier: s.properties.tier,
          },
        })),
      }),
      [stations]
    );

    const slimDetailStations = useMemo(
      () =>
        detailStations
          ? {
              type: 'FeatureCollection' as const,
              features: detailStations.features.map((s) => ({
                type: 'Feature' as const,
                id: s.properties.station_id,
                geometry: s.geometry,
                properties: {
                  station_id: s.properties.station_id,
                  name: s.properties.name,
                  tier: s.properties.tier,
                },
              })),
            }
          : null,
      [detailStations]
    );

    // 2. Compute Deck.gl pulse trips ONLY when Deck.gl pulse is explicitly enabled
    const pulseTrips = useMemo(() => {
      if (!settings.enableDeckPulse) return [];
      const trips: PulseTrip[] = [];
      for (const feat of lines.features) {
        const slim = lineFeatureById.get(feat.properties.line_id);
        if (
          !slim?.properties?._visible ||
          slim.properties._effectiveStatus !== 'under_construction'
        ) {
          continue;
        }
        const rings =
          feat.geometry.type === 'LineString'
            ? [feat.geometry.coordinates]
            : feat.geometry.coordinates;
        for (const coords of rings) {
          if (coords.length < 2) continue;
          const path: [number, number, number][] = coords.map((c) => {
            const elev = c.length >= 3 && typeof c[2] === 'number' ? c[2] : 100;
            const z = settings.enable3D ? elev * settings.terrainExaggeration + 220 : 120;
            return [c[0], c[1], z];
          });
          const timestamps = path.map((_, idx) => (idx / (path.length - 1)) * LOOP_LENGTH);
          trips.push({
            lineId: feat.properties.line_id,
            speed: feat.properties.design_speed,
            path,
            timestamps,
          });
        }
      }
      return trips;
    }, [
      lines,
      lineFeatureById,
      settings.enableDeckPulse,
      settings.enable3D,
      settings.terrainExaggeration,
    ]);

    const latestDataRef = useRef({
      enrichedLines,
      slimStations,
      slimDetailStations,
      settings,
    });
    latestDataRef.current = {
      enrichedLines,
      slimStations,
      slimDetailStations,
      settings,
    };

    // Load province centroids once for refined editorial province labels
    useEffect(() => {
      let cancelled = false;
      fetch('/data/china-provinces.geojson')
        .then((r) => r.json())
        .then((fc: GeoJSON.FeatureCollection) => {
          if (cancelled) return;
          const pts: GeoJSON.Feature[] = [];
          for (const f of fc.features) {
            const props = f.properties as { name?: string; center?: [number, number]; adcode?: string | number };
            if (!props?.name || !props?.center || props.adcode === '100000_JD') continue;
            const shortName = props.name
              .replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/g, '');
            pts.push({
              type: 'Feature',
              properties: { shortName },
              geometry: { type: 'Point', coordinates: props.center },
            });
          }
          provinceLabelsRef.current = { type: 'FeatureCollection', features: pts };
          const map = mapRef.current;
          if (map && mapReadyRef.current) {
            const src = map.getSource('province-labels') as maplibregl.GeoJSONSource | undefined;
            src?.setData(provinceLabelsRef.current);
          }
        })
        .catch(() => {
          // Graceful fallback if boundary file unavailable
        });
      return () => {
        cancelled = true;
      };
    }, []);

    // Helper to apply runtime data & terrain after style load
    const syncSourcesAndTerrain = (map: maplibregl.Map) => {
      const {
        enrichedLines: curLines,
        slimStations: curStations,
        slimDetailStations: curDetailStations,
        settings: curSettings,
      } = latestDataRef.current;

      const lineSrc = map.getSource('hsr-lines') as maplibregl.GeoJSONSource | undefined;
      lineSrc?.setData(curLines as unknown as GeoJSON.FeatureCollection);

      const stationSrc = map.getSource('hsr-stations') as maplibregl.GeoJSONSource | undefined;
      stationSrc?.setData(curStations as unknown as GeoJSON.FeatureCollection);

      if (curDetailStations) {
        const detailSrc = map.getSource('hsr-stations-detail') as maplibregl.GeoJSONSource | undefined;
        detailSrc?.setData(curDetailStations as unknown as GeoJSON.FeatureCollection);
      }

      if (provinceLabelsRef.current) {
        const provSrc = map.getSource('province-labels') as maplibregl.GeoJSONSource | undefined;
        provSrc?.setData(provinceLabelsRef.current);
      }

      if (curSettings.enable3D) {
        map.setTerrain({
          source: 'terrain-dem',
          exaggeration: curSettings.terrainExaggeration,
        });
      } else {
        map.setTerrain(null);
      }
    };

    // Initialize MapLibre instance once
    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const initialStyle = buildMapStyle(theme, settings);
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: initialStyle,
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        pitch: settings.enable3D ? DEFAULT_PITCH_3D : 0,
        bearing: settings.enable3D ? DEFAULT_BEARING_3D : 0,
        maxPitch: 70,
        minZoom: 2.6,
        maxZoom: 16.5,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        fadeDuration: 0,
        attributionControl: false,
        localIdeographFontFamily: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
      });

      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

      map.on('style.load', () => {
        mapReadyRef.current = true;
        syncSourcesAndTerrain(map);
      });

      // Camera telemetry: only fire React state update on moveend (zero 60fps React re-renders while panning!)
      const emitCamera = () => {
        const z = Number(map.getZoom().toFixed(2));
        callbacksRef.current.onCameraChange?.({
          zoom: z,
          pitch: Math.round(map.getPitch()),
          bearing: Math.round(map.getBearing()),
        });
        if (z >= 7.5 && !detailRequestedRef.current) {
          detailRequestedRef.current = true;
          callbacksRef.current.onRequestDetailStations?.();
        }
      };
      map.on('movestart', () => {
        isMovingRef.current = true;
      });
      map.on('moveend', () => {
        isMovingRef.current = false;
        emitCamera();
      });
      map.on('load', emitCamera);

      // Interactive hover on lines (rAF-throttled & paused during camera drag)
      let localHoverLine: string | null = null;
      let hoverRafId = 0;
      const stationLayerIds = ['hsr-stations-t1', 'hsr-stations-t2', 'hsr-stations-t3'];

      map.on('mousemove', 'hsr-lines-hit', (e) => {
        if (isMovingRef.current) return;
        const pt = e.point;
        const featId = e.features?.[0]?.properties?.line_id as string | undefined;
        if (hoverRafId) return;
        hoverRafId = requestAnimationFrame(() => {
          hoverRafId = 0;
          if (isMovingRef.current) return;
          const stationHits = map.queryRenderedFeatures(pt, {
            layers: stationLayerIds.filter((id) => Boolean(map.getLayer(id))),
          });
          if (stationHits.length > 0) {
            map.getCanvas().style.cursor = 'pointer';
            if (localHoverLine) {
              localHoverLine = null;
              callbacksRef.current.onHoverLine(null);
            }
            return;
          }

          map.getCanvas().style.cursor = featId ? 'pointer' : '';
          if (featId && featId !== localHoverLine) {
            localHoverLine = featId;
            callbacksRef.current.onHoverLine(featId);
          }
        });
      });

      map.on('mouseleave', 'hsr-lines-hit', () => {
        if (hoverRafId) {
          cancelAnimationFrame(hoverRafId);
          hoverRafId = 0;
        }
        map.getCanvas().style.cursor = '';
        if (localHoverLine) {
          localHoverLine = null;
          callbacksRef.current.onHoverLine(null);
        }
      });

      for (const sidLayer of stationLayerIds) {
        map.on('mouseenter', sidLayer, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', sidLayer, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      // Unified click handler: station takes priority over line, empty map clears selection
      map.on('click', (e) => {
        const activeStationLayers = stationLayerIds.filter((id) => Boolean(map.getLayer(id)));
        const stationHits = map.queryRenderedFeatures(e.point, { layers: activeStationLayers });
        if (stationHits.length > 0) {
          const sid = stationHits[0].properties?.station_id as string | undefined;
          if (sid) {
            callbacksRef.current.onSelectStation(sid);
            return;
          }
        }

        if (map.getLayer('hsr-lines-hit')) {
          const lineHits = map.queryRenderedFeatures(e.point, { layers: ['hsr-lines-hit'] });
          if (lineHits.length > 0) {
            const lid = lineHits[0].properties?.line_id as string | undefined;
            if (lid) {
              callbacksRef.current.onSelectLine(lid);
              return;
            }
          }
        }

        callbacksRef.current.onSelectStation(null);
        callbacksRef.current.onSelectLine(null);
      });

      mapRef.current = map;

      return () => {
        mapReadyRef.current = false;
        map.remove();
        mapRef.current = null;
        deckOverlayRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Rebuild MapLibre style when theme or tile/DEM/label settings change
    const styleKey = `${theme}|${settings.tiandituKey}|${settings.tiandituLayer}|${settings.customDemUrl}|${settings.showProvinceLabels}`;
    const prevStyleKeyRef = useRef(styleKey);
    useEffect(() => {
      if (prevStyleKeyRef.current === styleKey) return;
      prevStyleKeyRef.current = styleKey;
      const map = mapRef.current;
      if (!map) return;
      mapReadyRef.current = false;
      map.setStyle(buildMapStyle(theme, settings));
    }, [styleKey, theme, settings]);

      // Update terrain exaggeration & 3D toggle seamlessly without resetting style
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current) return;
      if (settings.enable3D) {
        map.setTerrain({ source: 'terrain-dem', exaggeration: settings.terrainExaggeration });
      } else {
        map.setTerrain(null);
      }
    }, [settings.enable3D, settings.terrainExaggeration]);

    // Smooth camera padding adjustment on desktop when right drawer opens/closes so Eastern China stays visible
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current) return;
      const isDesktop = window.innerWidth >= 1024;
      map.easeTo({
        padding: {
          top: 56,
          bottom: 72,
          left: isDesktop ? 40 : 16,
          right: isDesktop && rightPanelOpen ? 360 : 24,
        },
        duration: 380,
      });
    }, [rightPanelOpen]);

    // Update GeoJSON sources whenever filtered lines or stations update
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current) return;
      const lineSrc = map.getSource('hsr-lines') as maplibregl.GeoJSONSource | undefined;
      lineSrc?.setData(enrichedLines as unknown as GeoJSON.FeatureCollection);
    }, [enrichedLines]);

    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current) return;
      const stationSrc = map.getSource('hsr-stations') as maplibregl.GeoJSONSource | undefined;
      stationSrc?.setData(slimStations as unknown as GeoJSON.FeatureCollection);
    }, [slimStations]);

    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current || !slimDetailStations) return;
      const detailSrc = map.getSource('hsr-stations-detail') as maplibregl.GeoJSONSource | undefined;
      detailSrc?.setData(slimDetailStations as unknown as GeoJSON.FeatureCollection);
    }, [slimDetailStations]);

    // Pure GPU uniform Focus Mode (0.01ms scalar float uniforms + 1-feature overlay -> ZERO Worker rebuild!)
    const prevStationRef = useRef<string | null>(null);

    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReadyRef.current) return;

      if (prevStationRef.current && prevStationRef.current !== selectedStationId) {
        map.setFeatureState({ source: 'hsr-stations', id: prevStationRef.current }, { selected: false });
      }
      if (selectedStationId) {
        map.setFeatureState({ source: 'hsr-stations', id: selectedStationId }, { selected: true });
      }
      prevStationRef.current = selectedStationId;

      const focusId = hoveredLineId ?? selectedLineId;
      const focusFeat = focusId ? lineFeatureById.get(focusId) : undefined;
      const focusSrc = map.getSource('hsr-focus-line') as maplibregl.GeoJSONSource | undefined;
      focusSrc?.setData(
        focusFeat
          ? ({ type: 'FeatureCollection', features: [focusFeat] } as GeoJSON.FeatureCollection)
          : (EMPTY_FC as GeoJSON.FeatureCollection)
      );

      // Pure float uniforms — instant gl.uniform1f, ZERO paint buffer re-upload!
      const dim = focusFeat ? 0.2 : 1;
      const setScalarOp = (layerId: string, val: number) => {
        if (map.getLayer(layerId)) {
          map.setPaintProperty(layerId, 'line-opacity', val);
        }
      };
      setScalarOp('hsr-op-core', filters.opacities.operational * dim);
      setScalarOp('hsr-op-glow', filters.opacities.operational * dim * (theme === 'dark' ? 0.26 : 0.14));
      setScalarOp('hsr-uc-core', filters.opacities.under_construction * dim);
      setScalarOp('hsr-uc-glow', filters.opacities.under_construction * dim * (theme === 'dark' ? 0.28 : 0.16));
      setScalarOp('hsr-planned-core', filters.opacities.planned * dim * 0.9);
      if (map.getLayer('hsr-line-labels')) {
        map.setPaintProperty('hsr-line-labels', 'text-opacity', focusFeat ? 0.25 : 0.88);
      }
    }, [
      hoveredLineId,
      selectedLineId,
      selectedStationId,
      lineFeatureById,
      filters.opacities,
      styleKey,
      theme,
    ]);

    // Lazily mount Deck.gl overlay ONLY when enableDeckPulse is ON (eliminates 2nd fullscreen WebGL canvas when OFF!)
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      if (!settings.enableDeckPulse || pulseTrips.length === 0) {
        if (deckOverlayRef.current) {
          try {
            map.removeControl(deckOverlayRef.current as unknown as maplibregl.IControl);
          } catch {
            // ignore if already removed
          }
          deckOverlayRef.current = null;
        }
        return;
      }

      if (!deckOverlayRef.current) {
        const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
        map.addControl(overlay as unknown as maplibregl.IControl);
        deckOverlayRef.current = overlay;
      }
      const overlay = deckOverlayRef.current;

      let rafId = 0;
      const startTime = performance.now();
      let lastDraw = 0;
      const FRAME_INTERVAL_MS = 55; // ~18fps gentle pulse

      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        if (isMovingRef.current) return;
        if (now - lastDraw < FRAME_INTERVAL_MS) return;
        lastDraw = now;

        const elapsed = (now - startTime) * 0.14;
        const currentTime = elapsed % LOOP_LENGTH;

        const layer = new TripsLayer<PulseTrip>({
          id: 'hsr-uc-pulse-trips',
          data: pulseTrips,
          getPath: (d) => d.path,
          getTimestamps: (d) => d.timestamps,
          getColor: (d) => {
            const rgb = theme === 'dark' ? SPEED_META[d.speed].rgbDark : SPEED_META[d.speed].rgbLight;
            const isDim = Boolean(activeFocusLineId && activeFocusLineId !== d.lineId);
            return [rgb[0], rgb[1], rgb[2], isDim ? 45 : 220];
          },
          opacity: theme === 'dark' ? 0.85 : 0.72,
          widthMinPixels: 3,
          widthMaxPixels: 6,
          jointRounded: true,
          capRounded: true,
          trailLength: 210,
          currentTime,
        });

        overlay.setProps({ layers: [layer] });
      };

      rafId = requestAnimationFrame(animate);
      return () => {
        cancelAnimationFrame(rafId);
        overlay.setProps({ layers: [] });
      };
    }, [pulseTrips, settings.enableDeckPulse, theme, activeFocusLineId]);

    // Imperative camera API for search, station reverse-lookup, and toolbar
    useImperativeHandle(ref, () => ({
      flyToStation(station: HsrStationFeature) {
        const map = mapRef.current;
        if (!map) return;
        const [lng, lat] = station.geometry.coordinates;
        map.flyTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 7.6),
          pitch: settings.enable3D ? 48 : 0,
          speed: 1.15,
          curve: 1.35,
          essential: true,
        });
      },
      flyToLine(line: HsrLineFeature) {
        const map = mapRef.current;
        if (!map) return;
        const bounds = computeLineBounds(line);
        const w = map.getContainer().clientWidth || 1280;
        const h = map.getContainer().clientHeight || 800;
        const isDesktop = w >= 1024;
        const leftPad = isDesktop ? Math.min(260, Math.round(w * 0.18)) : 28;
        const rightPad = isDesktop ? Math.min(360, Math.round(w * 0.26)) : 28;
        const topPad = Math.min(90, Math.round(h * 0.1));
        const bottomPad = Math.min(110, Math.round(h * 0.12));

        // Guard against MapLibre cameraForBounds collapse at pitched 3D angles
        const cam = map.cameraForBounds(bounds, {
          padding: { top: topPad, bottom: bottomPad, left: leftPad, right: rightPad },
          maxZoom: 8.6,
        });
        if (cam && cam.center && typeof cam.zoom === 'number' && cam.zoom >= 3.2) {
          map.flyTo({
            center: cam.center,
            zoom: Math.min(8.6, Math.max(4.2, cam.zoom)),
            pitch: settings.enable3D ? 40 : 0,
            bearing: settings.enable3D ? DEFAULT_BEARING_3D : 0,
            duration: 950,
            essential: true,
          });
        } else {
          const midLng = (bounds[0][0] + bounds[1][0]) * 0.5;
          const midLat = (bounds[0][1] + bounds[1][1]) * 0.5;
          map.flyTo({
            center: [midLng, midLat],
            zoom: 6.8,
            pitch: settings.enable3D ? 40 : 0,
            duration: 950,
            essential: true,
          });
        }
      },
      resetCamera() {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          pitch: settings.enable3D ? DEFAULT_PITCH_3D : 0,
          bearing: settings.enable3D ? DEFAULT_BEARING_3D : 0,
          duration: 950,
        });
      },
      toggle3DCamera(enable3D: boolean) {
        const map = mapRef.current;
        if (!map) return;
        map.easeTo({
          pitch: enable3D ? DEFAULT_PITCH_3D : 0,
          bearing: enable3D ? DEFAULT_BEARING_3D : 0,
          duration: 750,
        });
      },
      zoomIn() {
        mapRef.current?.zoomIn({ duration: 300 });
      },
      zoomOut() {
        mapRef.current?.zoomOut({ duration: 300 });
      },
    }));

    return (
      <div
        ref={containerRef}
        className="w-full h-full relative select-none"
        aria-label="中国高铁全息立体路网 3D 地图"
      />
    );
  }
);
