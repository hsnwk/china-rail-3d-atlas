export type LineStatus = 'operational' | 'under_construction' | 'planned';

export type SubStage =
  | 'operational'
  | 'joint_testing'
  | 'under_construction'
  | 'preliminary_design'
  | 'feasibility_approved'
  | 'long_term_plan';

export type SpeedTier = 400 | 350 | 250 | 200 | 160 | 120 | 100;

export type ServiceType = 'passenger_hsr' | 'mixed' | 'freight';

export type StationTier = 1 | 2 | 3;

export type ThemeMode = 'dark' | 'light';

export interface ElevationSample {
  distance_km: number;
  elevation_m: number;
  label?: string;
}

export interface SourceLink {
  title: string;
  url: string;
  date?: string;
}

export interface HsrLineProperties {
  line_id: string;
  name: string;
  parent_line_id?: string;
  parent_line_name?: string;
  corridors: string[];
  status: LineStatus;
  sub_stage: SubStage;
  service_type?: ServiceType;
  design_speed: SpeedTier;
  operating_speed: number | null;
  length_km: number;
  bridge_tunnel_ratio: number | null;
  start_year: number | null;
  open_year: number | null;
  year_estimated?: boolean;
  station_ids: string[];
  elevation_profile: ElevationSample[];
  notes: string;
  sources: SourceLink[];
}

export type Coord2DOr3D = [number, number] | [number, number, number];

export type HsrLineGeometry =
  | {
      type: 'LineString';
      /** Coordinates in WGS-84: [longitude, latitude] or [longitude, latitude, elevation_m] */
      coordinates: Coord2DOr3D[];
    }
  | {
      type: 'MultiLineString';
      coordinates: Coord2DOr3D[][];
    };

export interface HsrLineFeature {
  type: 'Feature';
  id?: string | number;
  properties: HsrLineProperties;
  geometry: HsrLineGeometry;
}

export interface HsrLinesGeoJSON {
  type: 'FeatureCollection';
  metadata?: {
    version: string;
    updated_at: string;
    crs: 'WGS-84 / CGCS2000';
    description?: string;
  };
  features: HsrLineFeature[];
}

export interface HsrStationProperties {
  station_id: string;
  name: string;
  pinyin?: string;
  province: string;
  city: string;
  tier: StationTier;
  platforms: number | null;
  tracks: number | null;
  hub_role: string;
  major_directions: string[];
  metro_connections: string[];
  elevation_m?: number;
  status?: LineStatus;
}

export interface HsrStationFeature {
  type: 'Feature';
  id?: string | number;
  properties: HsrStationProperties;
  geometry: {
    type: 'Point';
    coordinates: [number, number] | [number, number, number];
  };
}

export interface HsrStationsGeoJSON {
  type: 'FeatureCollection';
  metadata?: {
    version: string;
    updated_at: string;
    crs: 'WGS-84 / CGCS2000';
  };
  features: HsrStationFeature[];
}

export interface FilterState {
  statuses: Record<LineStatus, boolean>;
  opacities: Record<LineStatus, number>;
  serviceTypes: Record<ServiceType, boolean>;
  speeds: Record<SpeedTier, boolean>;
  subStages: Record<SubStage, boolean>;
  activeCorridors: string[];
  timeSliderEnabled: boolean;
  /** 2008..2035; when currentYear === 2035, includes long-term planned lines */
  currentYear: number;
}

export interface MapSettings {
  tiandituKey: string;
  tiandituLayer: 'none' | 'vec' | 'img';
  customDemUrl: string;
  terrainExaggeration: number;
  enableDeckPulse: boolean;
  enable3D: boolean;
  showProvinceLabels: boolean;
}

export interface EffectiveLineState {
  visible: boolean;
  effectiveStatus: LineStatus;
  opacity: number;
}

export interface TopologyIndex {
  lineById: Map<string, HsrLineFeature>;
  stationById: Map<string, HsrStationFeature>;
  /** Automatically computed M:N reverse lookup: station_id -> passing line features */
  linesByStationId: Map<string, HsrLineFeature[]>;
  /** Corridor name -> line features */
  linesByCorridor: Map<string, HsrLineFeature[]>;
}
