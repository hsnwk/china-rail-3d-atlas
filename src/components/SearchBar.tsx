import { forwardRef, memo, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Search, TrainFront, MapPin, X } from 'lucide-react';
import { getSpeedColor, SERVICE_TYPE_META, STATUS_META } from '../config/theme';
import type {
  HsrLineFeature,
  HsrLinesGeoJSON,
  HsrStationFeature,
  HsrStationsGeoJSON,
  ThemeMode,
} from '../types/hsr';

export interface SearchBarHandle {
  focus: () => void;
}

interface SearchBarProps {
  lines: HsrLinesGeoJSON;
  stations: HsrStationsGeoJSON;
  theme: ThemeMode;
  embedded?: boolean;
  onPickLine: (line: HsrLineFeature) => void;
  onPickStation: (station: HsrStationFeature) => void;
}

type SearchResultItem =
  | { kind: 'line'; item: HsrLineFeature }
  | { kind: 'station'; item: HsrStationFeature };

export const SearchBar = memo(
  forwardRef<SearchBarHandle, SearchBarProps>(function SearchBar(
    { lines, stations, theme, embedded = false, onPickLine, onPickStation },
    ref
  ) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [activeIdx, setActiveIdx] = useState(0);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useImperativeHandle(ref, () => ({
      focus() {
        inputRef.current?.focus();
        setOpen(true);
      },
    }));

    const results = useMemo<SearchResultItem[]>(() => {
      const q = query.trim().toLowerCase();
      if (!q) return [];

      const matchedLines: SearchResultItem[] = lines.features
        .filter((l) => {
          const p = l.properties;
          return (
            p.name.toLowerCase().includes(q) ||
            (p.parent_line_name && p.parent_line_name.toLowerCase().includes(q)) ||
            p.corridors.some((c) => c.toLowerCase().includes(q))
          );
        })
        .slice(0, 5)
        .map((item) => ({ kind: 'line', item }));

      const matchedStations: SearchResultItem[] = stations.features
        .filter((s) => {
          const p = s.properties;
          return (
            p.name.toLowerCase().includes(q) ||
            p.city.toLowerCase().includes(q) ||
            p.province.toLowerCase().includes(q) ||
            (p.pinyin && p.pinyin.toLowerCase().includes(q))
          );
        })
        .sort((a, b) => a.properties.tier - b.properties.tier)
        .slice(0, 6)
        .map((item) => ({ kind: 'station', item }));

      return [...matchedLines, ...matchedStations];
    }, [query, lines, stations]);

    const handleSelect = (res: SearchResultItem) => {
      if (res.kind === 'line') {
        onPickLine(res.item);
      } else {
        onPickStation(res.item);
      }
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
    };

    return (
      <div className={embedded ? 'relative w-full' : 'relative w-[min(340px,calc(100vw-2rem))]'}>
        <div
          className={`flex items-center gap-2 transition-all ${
            embedded
              ? 'rounded-xl px-3 py-2 bg-[var(--surface-input)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-primary)]/70'
              : 'glass-panel rounded-xl px-3.5 py-2.5 focus-within:border-[var(--border-strong)]'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                inputRef.current?.blur();
                return;
              }
              if (!open || results.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % results.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + results.length) % results.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                handleSelect(results[activeIdx]);
              }
            }}
            placeholder="搜索线路、车站或通道（如 北京南 / 郑渝）"
            aria-label="搜索线路、车站或通道"
            className="w-full bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-0.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-muted)]"
              aria-label="清空搜索"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd
              className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono-num rounded bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] shrink-0"
              title="按 / 键快速聚焦搜索"
            >
              /
            </kbd>
          )}
        </div>

        {open && query.trim().length > 0 && (
          <div className="glass-panel-strong absolute left-0 right-0 mt-2 rounded-xl overflow-hidden max-h-80 overflow-y-auto editorial-scroll z-40 animate-[slideDown_140ms_ease-out]">
            {results.length === 0 ? (
              <div className="px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                未找到与「{query}」匹配的线路或车站
              </div>
            ) : (
              <div className="py-1">
                {results.map((res, idx) => {
                  const isActive = idx === activeIdx;
                  if (res.kind === 'line') {
                    const p = res.item.properties;
                    const speedColor = getSpeedColor(p.design_speed, theme);
                    return (
                      <button
                        key={`l-${p.line_id}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelect(res);
                        }}
                        onMouseEnter={() => setActiveIdx(idx)}
                        className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                          isActive ? 'bg-[var(--surface-hover)]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: speedColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium truncate text-[var(--text-primary)]">
                              {p.name}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                              {p.corridors.join(' · ')} · {p.length_km} km
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                            {SERVICE_TYPE_META[p.service_type ?? 'passenger_hsr'].shortLabel}
                          </span>
                          <span
                            className="font-mono-num text-[10px] px-1.5 py-0.5 rounded font-medium"
                            style={{
                              color: speedColor,
                              backgroundColor: `${speedColor}1a`,
                            }}
                          >
                            {p.design_speed}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            {STATUS_META[p.status].shortLabel}
                          </span>
                        </div>
                      </button>
                    );
                  }

                  const sp = res.item.properties;
                  const scaleText =
                    sp.platforms && sp.tracks ? ` · ${sp.platforms}台${sp.tracks}线` : '';
                  return (
                    <button
                      key={`s-${sp.station_id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(res);
                      }}
                      onMouseEnter={() => setActiveIdx(idx)}
                      className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                        isActive ? 'bg-[var(--surface-hover)]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium truncate text-[var(--text-primary)]">
                            {sp.name}
                          </div>
                          <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                            {sp.province}
                            {sp.city && sp.city !== sp.province ? ` · ${sp.city}` : ''}
                            {scaleText}
                          </div>
                        </div>
                      </div>
                      <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--text-secondary)] shrink-0">
                        <TrainFront className="w-2.5 h-2.5" />
                        {sp.tier === 1 ? '特等枢纽' : sp.tier === 2 ? '核心站' : '沿线站'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  })
);
