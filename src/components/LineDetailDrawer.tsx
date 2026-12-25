import {
  X,
  Gauge,
  Ruler,
  Mountain,
  Calendar,
  ExternalLink,
  MapPin,
  Route,
  LocateFixed,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSpeedColor, SERVICE_TYPE_META, STATUS_META, SUB_STAGE_META } from '../config/theme';
import type {
  HsrLineFeature,
  HsrStationFeature,
  ThemeMode,
  TopologyIndex,
} from '../types/hsr';

interface LineDetailDrawerProps {
  line: HsrLineFeature;
  topology: TopologyIndex;
  theme: ThemeMode;
  onClose: () => void;
  onFocusLine: (line: HsrLineFeature) => void;
  onSelectStation: (station: HsrStationFeature) => void;
}

export function LineDetailDrawer({
  line,
  topology,
  theme,
  onClose,
  onFocusLine,
  onSelectStation,
}: LineDetailDrawerProps) {
  const p = line.properties;
  const speedColor = getSpeedColor(p.design_speed, theme);

  const orderedStations = p.station_ids
    .map((id) => topology.stationById.get(id))
    .filter((s): s is HsrStationFeature => Boolean(s));

  const maxElev = Math.max(...p.elevation_profile.map((d) => d.elevation_m), 100);
  const minElev = Math.min(...p.elevation_profile.map((d) => d.elevation_m), 0);

  return (
    <aside className="glass-panel-strong rounded-2xl w-[388px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-148px)] flex flex-col overflow-hidden animate-[slideDown_160ms_ease-out] max-md:fixed max-md:inset-x-2.5 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:w-auto max-md:max-h-[66dvh] max-md:z-40">
      {/* Top Color Accent Rule */}
      <div className="h-1 w-full" style={{ backgroundColor: speedColor }} />
      <div className="md:hidden w-9 h-1 rounded-full bg-[var(--text-muted)]/35 mx-auto mt-2 shrink-0" />

      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-1.5">
            <span
              className="px-2 py-0.5 rounded text-[10px] font-semibold"
              style={{
                backgroundColor: `${speedColor}22`,
                color: speedColor,
                border: `1px solid ${speedColor}44`,
              }}
            >
              {STATUS_META[p.status].label} · {SUB_STAGE_META[p.sub_stage].label}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {SERVICE_TYPE_META[p.service_type ?? 'passenger_hsr'].shortLabel}
            </span>
            {p.parent_line_name && p.parent_line_name !== p.name && (
              <span className="text-[10px] text-[var(--text-muted)]">
                隶属 {p.parent_line_name}
              </span>
            )}
          </div>

          <h2 className="mt-1.5 text-base font-bold tracking-tight text-[var(--text-primary)] leading-snug">
            {p.name}
          </h2>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {p.corridors.map((c) => (
              <span
                key={c}
                className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1"
              >
                <Route className="w-2.5 h-2.5" />
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onFocusLine(line)}
            title="居中缩放至该线路全貌"
            className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭线路详情"
            className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="px-4 py-3.5 space-y-4 overflow-y-auto editorial-scroll">
        {/* Swiss Engineering KPI Grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <Gauge className="w-3 h-3" />
              设计 / 运营时速
            </div>
            <div className="mt-1 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              <span style={{ color: speedColor }}>{p.design_speed}</span>
              <span className="text-xs text-[var(--text-muted)] font-normal">
                {' '}
                / {p.operating_speed ? `${p.operating_speed}` : '待定'} km/h
              </span>
            </div>
          </div>

          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <Ruler className="w-3 h-3" />
              区段正线里程
            </div>
            <div className="mt-1 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              {p.length_km.toLocaleString()}
              <span className="text-xs text-[var(--text-muted)] font-normal"> km</span>
            </div>
          </div>

          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <Mountain className="w-3 h-3" />
              全线桥隧比
            </div>
            <div className="mt-1 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              {p.bridge_tunnel_ratio !== null
                ? `${p.bridge_tunnel_ratio}%`
                : p.status === 'planned'
                  ? '规划研究阶段'
                  : '暂无公开统计'}
            </div>
          </div>

          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <Calendar className="w-3 h-3" />
              开工 / 通车年份
            </div>
            <div className="mt-1 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              {p.open_year !== null
                ? `${p.start_year ?? '待考'} → ${p.open_year}`
                : p.status === 'operational'
                  ? '既有运营（年份待补）'
                  : `${p.start_year ?? '待定'} → 远期`}
            </div>
          </div>
        </div>

        {/* Ordered Station Sequence */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              沿线主要站点序列（{orderedStations.length} 座）
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">点击站点反查枢纽</span>
          </div>

          <div className="relative pl-3 space-y-1">
            <div
              className="absolute left-[17px] top-2.5 bottom-2.5 w-0.5 opacity-55"
              style={{ backgroundColor: speedColor }}
            />
            {orderedStations.map((st, idx) => {
              const sp = st.properties;
              const isTerminal = idx === 0 || idx === orderedStations.length - 1;
              return (
                <button
                  key={sp.station_id}
                  type="button"
                  onClick={() => onSelectStation(st)}
                  className="w-full relative flex items-center justify-between gap-2 py-1.5 pl-4 pr-2.5 rounded-lg hover:bg-[var(--surface-hover)] text-left transition-colors group"
                >
                  <span
                    className={`absolute left-[1px] rounded-full border-2 ${
                      isTerminal ? 'w-3 h-3' : 'w-2.5 h-2.5 left-[2px]'
                    }`}
                    style={{
                      backgroundColor: isTerminal ? speedColor : 'var(--surface-canvas)',
                      borderColor: speedColor,
                    }}
                  />
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-medium text-[var(--text-primary)] group-hover:underline truncate">
                      {sp.name}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                      {sp.city}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] shrink-0">
                    {sp.elevation_m !== undefined && (
                      <span className="font-mono-num">{sp.elevation_m}m</span>
                    )}
                    <MapPin className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Construction Notes & Sources */}
        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-[11px] font-semibold text-[var(--text-primary)]">
            工程亮点与建设动态
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{p.notes}</p>
          {p.sources.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {p.sources.map((src) => (
                <a
                  key={src.title}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-primary)] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  {src.title}
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Elevation Profile Chart */}
        {p.elevation_profile.length >= 2 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                沿线地形高程剖面图（DEM 趋势）
              </span>
              <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                {minElev}m ~ {maxElev}m
              </span>
            </div>

            <div className="h-36 w-full rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={p.elevation_profile}
                  margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="elevFillGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={speedColor} stopOpacity={0.45} />
                      <stop offset="95%" stopColor={speedColor} stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(71,85,105,0.12)'}
                  />
                  <XAxis
                    dataKey="distance_km"
                    tick={{ fontSize: 10, fill: theme === 'dark' ? '#8ea0b5' : '#64748b' }}
                    tickFormatter={(v) => `${v}k`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: theme === 'dark' ? '#8ea0b5' : '#64748b' }}
                    tickFormatter={(v) => `${v}m`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as {
                        distance_km: number;
                        elevation_m: number;
                        label?: string;
                      };
                      return (
                        <div className="glass-panel-strong rounded-lg px-2.5 py-1.5 text-[11px] shadow-md">
                          {pt.label && (
                            <div className="font-semibold text-[var(--text-primary)]">
                              {pt.label}
                            </div>
                          )}
                          <div className="font-mono-num text-[var(--text-secondary)]">
                            里程 {pt.distance_km} km · 海拔{' '}
                            <span style={{ color: speedColor }} className="font-semibold">
                              {pt.elevation_m} m
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="elevation_m"
                    stroke={speedColor}
                    strokeWidth={2}
                    fill="url(#elevFillGrad)"
                    activeDot={{ r: 4, fill: speedColor }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
