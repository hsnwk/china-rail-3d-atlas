import { memo, useEffect, useState } from 'react';
import { Play, Pause, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import { getSpeedColor, SPEED_TIERS } from '../config/theme';
import type { ThemeMode } from '../types/hsr';

interface TimeSliderBarProps {
  enabled: boolean;
  year: number;
  theme: ThemeMode;
  cameraZoom: number;
  cameraPitch: number;
  onToggleEnabled: () => void;
  onChangeYear: (year: number) => void;
}

const MIN_YEAR = 2008;
const MAX_YEAR = 2035;
const MILESTONE_YEARS = [2008, 2012, 2017, 2022, 2026, 2030, 2035];

export const TimeSliderBar = memo(function TimeSliderBar({
  enabled,
  year,
  theme,
  cameraZoom,
  cameraPitch,
  onToggleEnabled,
  onChangeYear,
}: TimeSliderBarProps) {
  const [playing, setPlaying] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setPlaying(false);
    }
  }, [enabled]);

  // Space shortcut to play/pause when timeline is open
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      setPlaying((p) => !p);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);

  useEffect(() => {
    if (!playing || !enabled) return;
    const timer = window.setInterval(() => {
      onChangeYear(year >= MAX_YEAR ? MIN_YEAR : year + 1);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, enabled, year, onChangeYear]);

  const lodLabel =
    cameraZoom < 6.4 ? '全国视角' : cameraZoom < 8.5 ? '省级视角' : '市县视角';

  return (
    <div className="flex flex-col items-center pointer-events-none">
      <div
        className={`glass-panel pointer-events-auto transition-all duration-200 ${
          enabled && !collapsed
            ? 'rounded-2xl px-4 py-3 max-md:px-3 max-md:py-2.5 w-[min(700px,calc(100vw-1.25rem))]'
            : 'rounded-full max-md:rounded-2xl px-3.5 py-2 max-md:px-2.5 max-md:py-1.5 max-w-[calc(100vw-1.25rem)] max-md:w-full'
        }`}
      >
        {/* Expandable Scrubber Above Control Row for Upward Reveal */}
        {enabled && !collapsed && (
          <div className="mb-3 pb-3 border-b border-[var(--border-subtle)] flex items-center gap-3 animate-[fadeIn_150ms_ease-out]">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? '暂停演进' : '自动播放演进'}
              className="w-8 h-8 rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center shrink-0 hover:brightness-110 transition shadow-sm"
              title={playing ? '暂停演进（Space）' : '自动播放演进（Space）'}
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>

            <div className="flex-1 min-w-0">
              <input
                type="range"
                min={MIN_YEAR}
                max={MAX_YEAR}
                step={1}
                value={year}
                onChange={(e) => {
                  setPlaying(false);
                  onChangeYear(Number(e.target.value));
                }}
                className="w-full h-1.5 accent-[var(--accent-primary)] cursor-pointer"
                aria-label="路网演进年份"
              />
              <div className="flex justify-between mt-1 font-mono-num text-[10px] text-[var(--text-muted)]">
                {MILESTONE_YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      onChangeYear(y);
                    }}
                    className={`hover:text-[var(--text-primary)] transition-colors ${
                      year === y ? 'text-[var(--accent-primary)] font-semibold' : ''
                    }`}
                  >
                    {y === 2035 ? '2035远期' : y}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-right shrink-0 w-24">
              <div className="font-mono-num text-lg font-bold text-[var(--text-primary)] leading-none">
                {year}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-1">
                {year >= 2035
                  ? '远期全景规划'
                  : year === 2026
                    ? '当前实况口径'
                    : year < 2026
                      ? '历史演进（含估算）'
                      : '规划推演'}
              </div>
            </div>
          </div>
        )}

        {/* Compact Stitch Bottom Island Row */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 flex-nowrap">
          {/* Speed Color Dots Legend */}
          <div className="flex items-center gap-2 max-md:gap-1.5 overflow-x-auto min-w-0">
            {SPEED_TIERS.map((spd) => {
              const col = getSpeedColor(spd, theme);
              return (
                <div
                  key={spd}
                  className="flex items-center gap-1 max-md:gap-0.5 text-[11px] max-md:text-[10px] shrink-0"
                  title={`设计时速 ${spd} km/h`}
                >
                  <span
                    className="w-2 h-2 max-md:w-1.5 max-md:h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: col }}
                  />
                  <span className="font-mono-num text-[var(--text-secondary)]">{spd}</span>
                </div>
              );
            })}
            <span className="hidden lg:inline text-[10px] text-[var(--text-muted)] border-l border-[var(--border-subtle)] pl-2.5 font-mono-num shrink-0">
              {cameraPitch}° · Z{cameraZoom.toFixed(1)} · {lodLabel}
            </span>
          </div>

          {/* Timeline Toggle Pill */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!enabled) setCollapsed(false);
                onToggleEnabled();
              }}
              className={`px-3 max-md:px-2.5 py-1 rounded-full text-[11px] max-md:text-[10.5px] font-medium flex items-center gap-1 border transition-all whitespace-nowrap ${
                enabled
                  ? 'bg-[var(--accent-primary)] text-white border-transparent shadow-sm'
                  : 'bg-[var(--accent-primary)]/10 text-[var(--text-primary)] border-[var(--accent-primary)]/40 hover:bg-[var(--accent-primary)]/20'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 max-md:w-3 max-md:h-3" />
              <span className="hidden sm:inline">{enabled ? '退出时间轴' : '时间轴演进 2008–2035'}</span>
              <span className="sm:hidden">{enabled ? '退出' : '时间轴'}</span>
            </button>

            {enabled && (
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                className="p-1 rounded-full hover:bg-[var(--surface-hover)] text-[var(--text-muted)]"
                aria-label={collapsed ? '展开时间轴滑块' : '折叠时间轴滑块'}
              >
                {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
