import type {
  EffectiveLineState,
  FilterState,
  HsrLineFeature,
  HsrLinesGeoJSON,
  HsrStationFeature,
  HsrStationsGeoJSON,
  LineStatus,
  TopologyIndex,
} from '../types/hsr';

/**
 * Builds an in-memory M:N topology index from decoupled lines & stations GeoJSON.
 * The relationship is defined exclusively via line.properties.station_ids,
 * eliminating duplicate manual maintenance.
 */
export function buildTopologyIndex(
  lines: HsrLinesGeoJSON,
  stations: HsrStationsGeoJSON
): TopologyIndex {
  const lineById = new Map<string, HsrLineFeature>();
  const stationById = new Map<string, HsrStationFeature>();
  const linesByStationId = new Map<string, HsrLineFeature[]>();
  const linesByCorridor = new Map<string, HsrLineFeature[]>();

  for (const st of stations.features) {
    stationById.set(st.properties.station_id, st);
    linesByStationId.set(st.properties.station_id, []);
  }

  for (const line of lines.features) {
    const props = line.properties;
    lineById.set(props.line_id, line);

    const uniqueStationIds = new Set(props.station_ids || []);
    for (const sid of uniqueStationIds) {
      const bucket = linesByStationId.get(sid);
      if (bucket) {
        bucket.push(line);
      } else {
        linesByStationId.set(sid, [line]);
      }
    }

    for (const corridor of props.corridors || []) {
      const bucket = linesByCorridor.get(corridor);
      if (bucket) {
        bucket.push(line);
      } else {
        linesByCorridor.set(corridor, [line]);
      }
    }
  }

  // Sort station's passing lines: operational -> under_construction -> planned, then speed desc
  const statusWeight: Record<LineStatus, number> = {
    operational: 0,
    under_construction: 1,
    planned: 2,
  };

  for (const [, list] of linesByStationId) {
    list.sort((a, b) => {
      const sw = statusWeight[a.properties.status] - statusWeight[b.properties.status];
      if (sw !== 0) return sw;
      return b.properties.design_speed - a.properties.design_speed;
    });
  }

  return { lineById, stationById, linesByStationId, linesByCorridor };
}

/**
 * Computes effective visibility, status, and opacity of a line segment under
 * current filters and optional Time Slider (2008..2035 strict historical evolution).
 */
export function evaluateLineState(
  line: HsrLineFeature,
  filters: FilterState
): EffectiveLineState {
  const p = line.properties;

  // 1. Service type filter (客专高铁 / 客货共线 / 重载货运)
  const svc = p.service_type ?? 'passenger_hsr';
  if (!filters.serviceTypes[svc]) {
    return { visible: false, effectiveStatus: p.status, opacity: 0 };
  }

  // 2. Speed filter (100-400 km/h)
  if (!filters.speeds[p.design_speed]) {
    return { visible: false, effectiveStatus: p.status, opacity: 0 };
  }

  // 3. Corridor filter (supports multi-corridor overlay)
  if (
    filters.activeCorridors.length > 0 &&
    !p.corridors.some((c) => filters.activeCorridors.includes(c))
  ) {
    return { visible: false, effectiveStatus: p.status, opacity: 0 };
  }

  let effectiveStatus: LineStatus = p.status;

  if (filters.timeSliderEnabled) {
    const year = filters.currentYear;
    const PRESENT_YEAR = 2026;
    const isHorizonFull = year >= 2035;

    if (year === PRESENT_YEAR) {
      // 当前实况年份：严格以真实 status 为准，避免将联调联试线路提前算入已开通
      if (p.status === 'operational') {
        effectiveStatus = 'operational';
      } else if (p.status === 'under_construction') {
        effectiveStatus = 'under_construction';
      } else {
        return { visible: false, effectiveStatus: 'planned', opacity: 0 };
      }
    } else if (year < PRESENT_YEAR) {
      // 严格历史演进：仅计入真实已通车或当年已开工线路
      if (p.status === 'operational' && p.open_year !== null && p.open_year <= year) {
        effectiveStatus = 'operational';
      } else if (p.start_year !== null && p.start_year <= year) {
        effectiveStatus = 'under_construction';
      } else {
        return { visible: false, effectiveStatus: 'planned', opacity: 0 };
      }
    } else {
      // 2027..2035 远期推演
      if (p.status === 'operational' || (p.open_year !== null && p.open_year <= year)) {
        effectiveStatus = 'operational';
      } else if (p.start_year !== null && p.start_year <= year) {
        effectiveStatus = 'under_construction';
      } else if (isHorizonFull) {
        effectiveStatus = 'planned';
      } else {
        return { visible: false, effectiveStatus: 'planned', opacity: 0 };
      }
    }
  } else {
    // Sub-stage filter only applies in normal (non-historical-replay) mode
    if (!filters.subStages[p.sub_stage]) {
      return { visible: false, effectiveStatus: p.status, opacity: 0 };
    }
  }

  // 3. Macro status switch
  if (!filters.statuses[effectiveStatus]) {
    return { visible: false, effectiveStatus, opacity: 0 };
  }

  return {
    visible: true,
    effectiveStatus,
    opacity: filters.opacities[effectiveStatus],
  };
}

export interface MileageStats {
  operationalKm: number;
  underConstructionKm: number;
  plannedKm: number;
  passengerKm: number;
  mixedKm: number;
  freightKm: number;
  totalVisibleKm: number;
  visibleSegmentCount: number;
  totalDatasetOperationalKm: number;
  totalDatasetAllKm: number;
}

/**
 * Deduplicates by physical line_id and summarizes visible mileage across statuses & service types.
 */
export function computeMileageStats(
  lines: HsrLinesGeoJSON,
  filters: FilterState
): MileageStats {
  const seenVisible = new Set<string>();
  const seenDataset = new Set<string>();

  let operationalKm = 0;
  let underConstructionKm = 0;
  let plannedKm = 0;
  let passengerKm = 0;
  let mixedKm = 0;
  let freightKm = 0;
  let visibleSegmentCount = 0;
  let totalDatasetOperationalKm = 0;
  let totalDatasetAllKm = 0;

  for (const line of lines.features) {
    const { line_id, length_km, status, service_type } = line.properties;

    if (!seenDataset.has(line_id)) {
      seenDataset.add(line_id);
      totalDatasetAllKm += length_km;
      if (status === 'operational') {
        totalDatasetOperationalKm += length_km;
      }
    }

    const state = evaluateLineState(line, filters);
    if (!state.visible || seenVisible.has(line_id)) continue;

    seenVisible.add(line_id);
    visibleSegmentCount += 1;

    if (state.effectiveStatus === 'operational') {
      operationalKm += length_km;
    } else if (state.effectiveStatus === 'under_construction') {
      underConstructionKm += length_km;
    } else {
      plannedKm += length_km;
    }

    const svc = service_type ?? 'passenger_hsr';
    if (svc === 'passenger_hsr') passengerKm += length_km;
    else if (svc === 'freight') freightKm += length_km;
    else mixedKm += length_km;
  }

  return {
    operationalKm: Math.round(operationalKm),
    underConstructionKm: Math.round(underConstructionKm),
    plannedKm: Math.round(plannedKm),
    passengerKm: Math.round(passengerKm),
    mixedKm: Math.round(mixedKm),
    freightKm: Math.round(freightKm),
    totalVisibleKm: Math.round(operationalKm + underConstructionKm + plannedKm),
    visibleSegmentCount,
    totalDatasetOperationalKm: Math.round(totalDatasetOperationalKm),
    totalDatasetAllKm: Math.round(totalDatasetAllKm),
  };
}

export function computeLineBounds(
  line: HsrLineFeature
): [[number, number], [number, number]] {
  const rings =
    line.geometry.type === 'LineString'
      ? [line.geometry.coordinates]
      : line.geometry.coordinates;

  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const coords of rings) {
    for (const pt of coords) {
      if (pt[0] < minLng) minLng = pt[0];
      if (pt[0] > maxLng) maxLng = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
}

export function validateLinesGeoJSON(raw: unknown): ValidationResult<HsrLinesGeoJSON> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['JSON 根节点必须是一个对象'] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'FeatureCollection' || !Array.isArray(obj.features)) {
    return { ok: false, errors: ['必须为标准 GeoJSON FeatureCollection 且包含 features 数组'] };
  }

  const validStatuses = new Set(['operational', 'under_construction', 'planned']);
  const validSpeeds = new Set([400, 350, 250, 200, 160, 120, 100]);

  obj.features.forEach((f: unknown, idx: number) => {
    const feat = f as Record<string, unknown>;
    const props = feat?.properties as Record<string, unknown> | undefined;
    const geom = feat?.geometry as Record<string, unknown> | undefined;

    if (!props || typeof props.line_id !== 'string' || !props.line_id.trim()) {
      errors.push(`第 ${idx + 1} 条要素缺少有效的 properties.line_id`);
    }
    if (!props || typeof props.name !== 'string') {
      errors.push(`第 ${idx + 1} 条要素缺少 properties.name`);
    }
    if (!props || !validStatuses.has(String(props.status))) {
      errors.push(`第 ${idx + 1} 条要素 properties.status 必须是 operational / under_construction / planned`);
    }
    if (!props || !validSpeeds.has(Number(props.design_speed))) {
      errors.push(`第 ${idx + 1} 条要素 properties.design_speed 必须是 400 / 350 / 250 / 200 / 160 / 120 / 100`);
    }
    const validGeom =
      geom &&
      ((geom.type === 'LineString' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) ||
        (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 1));
    if (!validGeom) {
      errors.push(`第 ${idx + 1} 条要素 geometry 必须为 LineString 或 MultiLineString`);
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 8) };
  }

  return { ok: true, data: raw as HsrLinesGeoJSON, errors: [] };
}

export function validateStationsGeoJSON(raw: unknown): ValidationResult<HsrStationsGeoJSON> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['JSON 根节点必须是一个对象'] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'FeatureCollection' || !Array.isArray(obj.features)) {
    return { ok: false, errors: ['必须为标准 GeoJSON FeatureCollection 且包含 features 数组'] };
  }

  obj.features.forEach((f: unknown, idx: number) => {
    const feat = f as Record<string, unknown>;
    const props = feat?.properties as Record<string, unknown> | undefined;
    const geom = feat?.geometry as Record<string, unknown> | undefined;

    if (!props || typeof props.station_id !== 'string' || !props.station_id.trim()) {
      errors.push(`第 ${idx + 1} 个站点缺少有效的 properties.station_id`);
    }
    if (!props || typeof props.name !== 'string') {
      errors.push(`第 ${idx + 1} 个站点缺少 properties.name`);
    }
    if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates) || geom.coordinates.length < 2) {
      errors.push(`第 ${idx + 1} 个站点 geometry 必须为 Point 坐标`);
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 8) };
  }

  return { ok: true, data: raw as HsrStationsGeoJSON, errors: [] };
}
