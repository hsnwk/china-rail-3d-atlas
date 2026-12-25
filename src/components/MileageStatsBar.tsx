import { memo } from 'react';
import type { MileageStats } from '../utils/topology';

interface MileageStatsBarProps {
  stats: MileageStats;
  activeCorridors: string[];
  timeSliderEnabled: boolean;
  currentYear: number;
  isCustomDataset: boolean;
}

export const MileageStatsBar = memo(function MileageStatsBar({
  stats,
  activeCorridors,
  timeSliderEnabled,
  currentYear,
  isCustomDataset,
}: MileageStatsBarProps) {
  const denom = Math.max(stats.totalVisibleKm, 1);
  const pctPassenger = Math.round((stats.passengerKm / denom) * 100);
  const pctFreight = Math.round((stats.freightKm / denom) * 100);
  const pctMixed = Math.max(0, 100 - pctPassenger - pctFreight);

  return (
    <div className="glass-panel rounded-2xl px-4 py-3 w-[min(336px,calc(100vw-2rem))] space-y-2.5">
      {/* Context Badges Row */}
      {(timeSliderEnabled || activeCorridors.length > 0 || isCustomDataset) && (
        <div className="flex items-center flex-wrap gap-1.5 text-[10px]">
          {timeSliderEnabled && (
            <span className="font-mono-num px-1.5 py-0.5 rounded-md bg-amber-500/18 text-amber-400 border border-amber-500/25 font-medium">
              {currentYear >= 2035 ? '2035 远期全景' : `${currentYear} 年`}
            </span>
          )}
          {activeCorridors.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-primary)]/18 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25 font-medium truncate max-w-[180px]">
              {activeCorridors.length === 1
                ? activeCorridors[0]
                : `已叠加 ${activeCorridors.length} 条通道`}
            </span>
          )}
          {isCustomDataset && (
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 font-medium">
              自定义数据
            </span>
          )}
        </div>
      )}

      {/* Primary Two-Column Stitch Telemetry */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-[10.5px] text-[var(--text-muted)]">已开通里程</div>
          <div className="mt-0.5 font-mono-num text-[19px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            {stats.operationalKm.toLocaleString()}
            <span className="text-[10.5px] font-normal text-[var(--text-muted)] ml-1">km</span>
          </div>
        </div>

        <div className="border-l border-[var(--border-subtle)] pl-3">
          <div className="text-[10.5px] text-[var(--text-muted)]">含在建及规划</div>
          <div className="mt-0.5 font-mono-num text-[19px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            {stats.totalVisibleKm.toLocaleString()}
            <span className="text-[10.5px] font-normal text-[var(--text-muted)] ml-1">km</span>
          </div>
        </div>
      </div>

      {/* Stitch 3-Segment Proportional Bar */}
      <div className="space-y-1.5 pt-0.5">
        <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--surface-elevated)] flex gap-0.5">
          {stats.passengerKm > 0 && (
            <div
              className="h-full rounded-l-full bg-[#E65341] transition-all duration-300"
              style={{ width: `${(stats.passengerKm / denom) * 100}%` }}
              title={`客专高铁 ${stats.passengerKm.toLocaleString()} km`}
            />
          )}
          {stats.mixedKm > 0 && (
            <div
              className="h-full bg-[#F5A623] transition-all duration-300"
              style={{ width: `${(stats.mixedKm / denom) * 100}%` }}
              title={`客货共线 ${stats.mixedKm.toLocaleString()} km`}
            />
          )}
          {stats.freightKm > 0 && (
            <div
              className="h-full rounded-r-full bg-[#3E8EF7] transition-all duration-300"
              style={{ width: `${(stats.freightKm / denom) * 100}%` }}
              title={`重载货运 ${stats.freightKm.toLocaleString()} km`}
            />
          )}
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono-num text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1" title={`${stats.passengerKm.toLocaleString()} km`}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#E65341]" />
            客专 {pctPassenger}%
          </span>
          <span className="inline-flex items-center gap-1" title={`${stats.mixedKm.toLocaleString()} km`}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]" />
            共线 {pctMixed}%
          </span>
          <span className="inline-flex items-center gap-1" title={`${stats.freightKm.toLocaleString()} km`}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#3E8EF7]" />
            货运 {pctFreight}%
          </span>
          <span className="text-[var(--text-muted)]">{stats.visibleSegmentCount} 条</span>
        </div>
      </div>
    </div>
  );
});
