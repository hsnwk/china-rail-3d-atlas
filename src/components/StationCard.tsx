import { X, MapPin, Compass, TrainFront, Navigation, ArrowUpRight } from 'lucide-react';
import { getSpeedColor, STATION_TIER_META, STATUS_META, SUB_STAGE_META } from '../config/theme';
import type { HsrLineFeature, HsrStationFeature, LineStatus, ThemeMode } from '../types/hsr';

interface StationCardProps {
  station: HsrStationFeature;
  passingLines: HsrLineFeature[];
  theme: ThemeMode;
  hoveredLineId: string | null;
  selectedLineId: string | null;
  onClose: () => void;
  onHoverLine: (lineId: string | null) => void;
  onSelectLine: (line: HsrLineFeature) => void;
}

const GROUP_ORDER: LineStatus[] = ['operational', 'under_construction', 'planned'];

export function StationCard({
  station,
  passingLines,
  theme,
  hoveredLineId,
  selectedLineId,
  onClose,
  onHoverLine,
  onSelectLine,
}: StationCardProps) {
  const p = station.properties;
  const [lng, lat] = station.geometry.coordinates;

  const grouped: Record<LineStatus, HsrLineFeature[]> = {
    operational: [],
    under_construction: [],
    planned: [],
  };

  for (const line of passingLines) {
    grouped[line.properties.status].push(line);
  }

  return (
    <aside className="glass-panel-strong rounded-2xl w-[min(336px,calc(100vw-1.5rem))] max-h-[calc(100vh-190px)] flex flex-col overflow-hidden animate-[fadeIn_160ms_ease-out] max-md:fixed max-md:inset-x-2.5 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:w-auto max-md:max-h-[64dvh] max-md:z-40">
      <div className="md:hidden w-9 h-1 rounded-full bg-[var(--text-muted)]/35 mx-auto mt-2 shrink-0" />
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide bg-[var(--accent-primary)]/18 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30">
              {STATION_TIER_META[p.tier].label}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {p.province} · {p.city}
            </span>
          </div>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
            {p.name}
            {p.status && p.status !== 'operational' && (
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                {STATUS_META[p.status].shortLabel}
              </span>
            )}
          </h2>
          <div className="mt-0.5 font-mono-num text-[10px] text-[var(--text-muted)] flex items-center gap-2.5">
            <span>
              {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
            </span>
            {p.elevation_m !== undefined && <span>海拔 {p.elevation_m}m</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          aria-label="关闭站点卡片"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="px-4 py-3.5 space-y-4 overflow-y-auto editorial-scroll">
        {/* Station Scale & Hub Positioning */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
              站场规模
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              {p.platforms && p.tracks ? `${p.platforms} 台 ${p.tracks} 线` : '暂无公开数据'}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
              拓扑关联线路
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
              {passingLines.length} 条区段
            </div>
          </div>
        </div>

        <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">枢纽定位：</span>
          {p.hub_role}
        </div>

        {/* Directions & Metro */}
        <div className="space-y-2">
          {p.major_directions.length > 0 && (
            <div className="flex items-start gap-2">
              <Compass className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--text-muted)]" />
              <div className="flex flex-wrap gap-1">
                {p.major_directions.map((dir) => (
                  <span
                    key={dir}
                    className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                  >
                    {dir}方向
                  </span>
                ))}
              </div>
            </div>
          )}

          {p.metro_connections.length > 0 && (
            <div className="flex items-start gap-2">
              <Navigation className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--text-muted)]" />
              <div className="flex flex-wrap gap-1">
                {p.metro_connections.map((m) => (
                  <span
                    key={m}
                    className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/10 text-sky-400 border border-sky-500/20"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* M:N Reverse Lookup Passing Lines */}
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-[var(--text-primary)] flex items-center gap-1.5">
              <TrainFront className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              途经线路拓扑反查
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">悬停预览 · 点击定位</span>
          </div>

          {passingLines.length === 0 ? (
            <div className="rounded-xl p-3 text-center text-xs text-[var(--text-muted)] bg-[var(--surface-elevated)]">
              当前数据集中暂无经过该站的线路
            </div>
          ) : (
            GROUP_ORDER.map((status) => {
              const items = grouped[status];
              if (items.length === 0) return null;
              return (
                <div key={status} className="space-y-1.5">
                  <div className="text-[10px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
                    <MapPin className="w-2.5 h-2.5" />
                    {STATUS_META[status].label}（{items.length}）
                  </div>
                  <div className="space-y-1.5">
                    {items.map((line) => {
                      const lp = line.properties;
                      const col = getSpeedColor(lp.design_speed, theme);
                      const isActive =
                        hoveredLineId === lp.line_id || selectedLineId === lp.line_id;
                      return (
                        <button
                          key={lp.line_id}
                          type="button"
                          onMouseEnter={() => onHoverLine(lp.line_id)}
                          onMouseLeave={() => onHoverLine(null)}
                          onClick={() => onSelectLine(line)}
                          className={`w-full rounded-xl px-3 py-2 text-left border transition-all flex items-center justify-between gap-2 group ${
                            isActive
                              ? 'bg-[var(--surface-elevated)] border-[var(--border-strong)] shadow-sm'
                              : 'bg-[var(--surface-elevated)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: col }}
                              />
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {lp.name}
                              </span>
                            </div>
                            <div className="mt-1 pl-4 flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                              <span className="font-mono-num" style={{ color: col }}>
                                {lp.design_speed} km/h
                              </span>
                              <span>·</span>
                              <span>{SUB_STAGE_META[lp.sub_stage].label}</span>
                              <span>·</span>
                              <span className="font-mono-num">
                                {lp.open_year
                                  ? `${lp.open_year}年`
                                  : lp.status === 'operational'
                                    ? '既有运营'
                                    : '远期'}
                              </span>
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
