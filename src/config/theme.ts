import type {
  FilterState,
  LineStatus,
  MapSettings,
  ServiceType,
  SpeedTier,
  StationTier,
  SubStage,
  ThemeMode,
} from '../types/hsr';

export const STATUS_META: Record<
  LineStatus,
  { label: string; shortLabel: string; description: string; dashPattern: string }
> = {
  operational: {
    label: '已建开通',
    shortLabel: '已建',
    description: '清晰实线 + 微弱柔光边缘',
    dashPattern: 'solid',
  },
  under_construction: {
    label: '在建工程',
    shortLabel: '在建',
    description: '规律长虚线 + 可选柔和流光',
    dashPattern: 'dashed',
  },
  planned: {
    label: '规划筹建',
    shortLabel: '规划',
    description: '细腻点线 + 低透明度视觉退让',
    dashPattern: 'dotted',
  },
};

export const SUB_STAGE_META: Record<
  SubStage,
  { label: string; macroStatus: LineStatus; order: number }
> = {
  operational: { label: '已开通', macroStatus: 'operational', order: 1 },
  joint_testing: { label: '联调联试', macroStatus: 'under_construction', order: 2 },
  under_construction: { label: '在建施工', macroStatus: 'under_construction', order: 3 },
  preliminary_design: { label: '初设批复', macroStatus: 'planned', order: 4 },
  feasibility_approved: { label: '可研批复', macroStatus: 'planned', order: 5 },
  long_term_plan: { label: '中长期规划', macroStatus: 'planned', order: 6 },
};

export const SERVICE_TYPES: ServiceType[] = ['passenger_hsr', 'mixed', 'freight'];

export const SERVICE_TYPE_META: Record<
  ServiceType,
  { label: string; shortLabel: string; desc: string }
> = {
  passenger_hsr: {
    label: '高速客运专线',
    shortLabel: '客专高铁',
    desc: '200–400 km/h 客运专线与城际高速铁路',
  },
  mixed: {
    label: '客货共线铁路',
    shortLabel: '客货共线',
    desc: '100–200 km/h 国家普速干线、快铁及支线',
  },
  freight: {
    label: '货运重载专线',
    shortLabel: '重载货运',
    desc: '100–120 km/h 西煤东运、北煤南运及疏港矿区专线',
  },
};

export const SPEED_TIERS: SpeedTier[] = [400, 350, 250, 200, 160, 120, 100];

export const SPEED_META: Record<
  SpeedTier,
  {
    label: string;
    shortLabel: string;
    desc: string;
    darkColor: string;
    lightColor: string;
    darkGlow: string;
    lightGlow: string;
    rgbDark: [number, number, number];
    rgbLight: [number, number, number];
  }
> = {
  400: {
    label: '400 km/h 试验/预留级',
    shortLabel: '400 预留',
    desc: 'CR450 试验或预留 400km/h 条件干线',
    darkColor: '#F5A623',
    lightColor: '#C97A00',
    darkGlow: 'rgba(245, 166, 35, 0.42)',
    lightGlow: 'rgba(201, 122, 0, 0.25)',
    rgbDark: [245, 166, 35],
    rgbLight: [201, 122, 0],
  },
  350: {
    label: '350 km/h 高速干线级',
    shortLabel: '350',
    desc: '国家八纵八横核心高速客运干线',
    darkColor: '#E65341',
    lightColor: '#C83E2B',
    darkGlow: 'rgba(230, 83, 65, 0.42)',
    lightGlow: 'rgba(200, 62, 43, 0.24)',
    rgbDark: [230, 83, 65],
    rgbLight: [200, 62, 43],
  },
  250: {
    label: '250 km/h 客专/山地高速',
    shortLabel: '250',
    desc: '山区客专、高寒与区域骨干高速线',
    darkColor: '#3E8EF7',
    lightColor: '#2563EB',
    darkGlow: 'rgba(62, 142, 247, 0.38)',
    lightGlow: 'rgba(37, 99, 235, 0.22)',
    rgbDark: [62, 142, 247],
    rgbLight: [37, 99, 235],
  },
  200: {
    label: '200 km/h 快铁/城际级',
    shortLabel: '200',
    desc: '城际客专、高原快铁及 200km/h 客货共线',
    darkColor: '#1BB889',
    lightColor: '#0F8A66',
    darkGlow: 'rgba(27, 184, 137, 0.36)',
    lightGlow: 'rgba(15, 138, 102, 0.22)',
    rgbDark: [27, 184, 137],
    rgbLight: [15, 138, 102],
  },
  160: {
    label: '160 km/h 普速干线提速级',
    shortLabel: '160',
    desc: '京广/京沪/陇海/沪昆等电气化普速客货主干',
    darkColor: '#9B7BF7',
    lightColor: '#6D48D6',
    darkGlow: 'rgba(155, 123, 247, 0.32)',
    lightGlow: 'rgba(109, 72, 214, 0.20)',
    rgbDark: [155, 123, 247],
    rgbLight: [109, 72, 214],
  },
  120: {
    label: '120 km/h 普速/重载货运级',
    shortLabel: '120',
    desc: '大秦/浩吉/瓦日/朔黄等重载煤运及区域普铁',
    darkColor: '#D9824C',
    lightColor: '#B45A24',
    darkGlow: 'rgba(217, 130, 76, 0.30)',
    lightGlow: 'rgba(180, 90, 36, 0.20)',
    rgbDark: [217, 130, 76],
    rgbLight: [180, 90, 36],
  },
  100: {
    label: '100 km/h 支线/疏港矿运级',
    shortLabel: '100',
    desc: '地方支线、港口疏港铁路、矿区及工业货线',
    darkColor: '#7F93A8',
    lightColor: '#5B6B7C',
    darkGlow: 'rgba(127, 147, 168, 0.26)',
    lightGlow: 'rgba(91, 107, 124, 0.18)',
    rgbDark: [127, 147, 168],
    rgbLight: [91, 107, 124],
  },
};

export const STATION_TIER_META: Record<StationTier, { label: string; minZoom: number }> = {
  1: { label: '特等枢纽站', minZoom: 2.5 },
  2: { label: '地级核心站', minZoom: 5.5 },
  3: { label: '沿线站点', minZoom: 7.5 },
};

export interface CorridorGroup {
  group: '八纵主通道' | '八横主通道' | '普速与重载货运大通道';
  items: string[];
}

export const CORRIDOR_GROUPS: CorridorGroup[] = [
  {
    group: '八纵主通道',
    items: [
      '沿海通道',
      '京沪通道',
      '京港（台）通道',
      '京哈—京港澳通道',
      '呼南通道',
      '京昆通道',
      '包（银）海通道',
      '兰（西）广通道',
    ],
  },
  {
    group: '八横主通道',
    items: [
      '绥满通道',
      '京兰通道',
      '青银通道',
      '陆桥通道',
      '沿江通道',
      '沪昆通道',
      '厦渝通道',
      '广昆通道',
    ],
  },
  {
    group: '普速与重载货运大通道',
    items: [
      '重载货运与煤运通道',
      '普速干线网',
      '普速支线与联络网',
      '高速客运网',
      '城际与都市圈铁路',
      '川藏战略通道',
    ],
  },
];

export const MAP_THEME_PALETTES: Record<
  ThemeMode,
  {
    oceanBg: string;
    chinaLandFill: string;
    chinaLandFillOpacity: number;
    hillshadeShadow: string;
    hillshadeHighlight: string;
    hillshadeAccent: string;
    hillshadeExaggeration: number;
    provinceBorder: string;
    nationalBorder: string;
    nationalBorderGlow: string;
    nineDashColor: string;
    provinceLabelColor: string;
    provinceLabelHalo: string;
    stationFill: string;
    stationStroke: string;
    stationTextColor: string;
    stationTextHalo: string;
    lineLabelColor: string;
    lineLabelHalo: string;
    skyColor: string;
    horizonColor: string;
  }
> = {
  dark: {
    oceanBg: '#0a121c',
    chinaLandFill: '#141f2e',
    chinaLandFillOpacity: 0.72,
    hillshadeShadow: '#050a11',
    hillshadeHighlight: '#3b4e68',
    hillshadeAccent: '#1c2b3e',
    hillshadeExaggeration: 0.78,
    provinceBorder: 'rgba(130, 154, 184, 0.24)',
    nationalBorder: 'rgba(196, 214, 236, 0.62)',
    nationalBorderGlow: 'rgba(110, 152, 204, 0.18)',
    nineDashColor: 'rgba(196, 214, 236, 0.58)',
    provinceLabelColor: 'rgba(148, 168, 194, 0.42)',
    provinceLabelHalo: 'rgba(10, 18, 28, 0.85)',
    stationFill: '#f4f7fb',
    stationStroke: '#0d1521',
    stationTextColor: '#e6edf6',
    stationTextHalo: 'rgba(10, 16, 26, 0.92)',
    lineLabelColor: '#cbd7e6',
    lineLabelHalo: 'rgba(10, 16, 26, 0.90)',
    skyColor: '#09111b',
    horizonColor: '#172538',
  },
  light: {
    oceanBg: '#dde6ec',
    chinaLandFill: '#efeae0',
    chinaLandFillOpacity: 0.76,
    hillshadeShadow: '#938c7c',
    hillshadeHighlight: '#fdfbf6',
    hillshadeAccent: '#c4bca9',
    hillshadeExaggeration: 0.62,
    provinceBorder: 'rgba(100, 112, 126, 0.28)',
    nationalBorder: 'rgba(64, 78, 94, 0.68)',
    nationalBorderGlow: 'rgba(120, 134, 148, 0.16)',
    nineDashColor: 'rgba(64, 78, 94, 0.62)',
    provinceLabelColor: 'rgba(86, 98, 112, 0.48)',
    provinceLabelHalo: 'rgba(245, 241, 232, 0.90)',
    stationFill: '#ffffff',
    stationStroke: '#1e293b',
    stationTextColor: '#1a2430',
    stationTextHalo: 'rgba(248, 245, 238, 0.95)',
    lineLabelColor: '#2c3b4d',
    lineLabelHalo: 'rgba(248, 245, 238, 0.92)',
    skyColor: '#dce6ee',
    horizonColor: '#f2efe8',
  },
};

export const DEFAULT_FILTER_STATE: FilterState = {
  statuses: {
    operational: true,
    under_construction: true,
    planned: true,
  },
  opacities: {
    operational: 0.92,
    under_construction: 0.94,
    planned: 0.68,
  },
  serviceTypes: {
    passenger_hsr: true,
    mixed: true,
    freight: true,
  },
  speeds: {
    400: true,
    350: true,
    250: true,
    200: true,
    160: true,
    120: true,
    100: true,
  },
  subStages: {
    operational: true,
    joint_testing: true,
    under_construction: true,
    preliminary_design: true,
    feasibility_approved: true,
    long_term_plan: true,
  },
  activeCorridors: [],
  timeSliderEnabled: false,
  currentYear: 2026,
};

export const DEFAULT_DEM_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const DEFAULT_MAP_SETTINGS: MapSettings = {
  tiandituKey: '',
  tiandituLayer: 'none',
  customDemUrl: DEFAULT_DEM_URL,
  terrainExaggeration: 1.35,
  enableDeckPulse: false,
  enable3D: true,
  showProvinceLabels: true,
};

export function getSpeedColor(speed: SpeedTier, theme: ThemeMode): string {
  return theme === 'dark' ? SPEED_META[speed].darkColor : SPEED_META[speed].lightColor;
}
