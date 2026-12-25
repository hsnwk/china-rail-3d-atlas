import { memo, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Database,
  Moon,
  Newspaper,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  CORRIDOR_GROUPS,
  DEFAULT_FILTER_STATE,
  getSpeedColor,
  SERVICE_TYPE_META,
  SERVICE_TYPES,
  SPEED_TIERS,
  STATUS_META,
  SUB_STAGE_META,
} from '../config/theme';
import type {
  FilterState,
  LineStatus,
  MapSettings,
  ServiceType,
  SpeedTier,
  SubStage,
  ThemeMode,
  TopologyIndex,
} from '../types/hsr';

interface LayerControlPanelProps {
  filters: FilterState;
  theme: ThemeMode;
  settings: MapSettings;
  topology: TopologyIndex;
  expanded: boolean;
  onToggleExpanded: () => void;
  onChangeFilters: (updater: (prev: FilterState) => FilterState) => void;
  onToggleTheme: () => void;
  onToggle3D: () => void;
  onTogglePulse: () => void;
  onResetCamera: () => void;
  onOpenDataManager: () => void;
  onOpenIntelCenter: () => void;
  pendingIntelCount: number;
  onOpenSettings: () => void;
  onResetFilters: () => void;
}

const STATUS_KEYS: LineStatus[] = ['operational', 'under_construction', 'planned'];
const SUB_STAGE_KEYS: SubStage[] = [
  'operational',
  'joint_testing',
  'under_construction',
  'preliminary_design',
  'feasibility_approved',
  'long_term_plan',
];

const SVC_DOT_COLOR: Record<ServiceType, string> = {
  passenger_hsr: '#E65341',
  mixed: '#F5A623',
  freight: '#3E8EF7',
};

type QuickPresetId = 'all' | 'hsr_only' | 'future' | 'freight';

export const LayerControlPanel = memo(function LayerControlPanel({
  filters,
  theme,
  settings,
  topology,
  expanded,
  onToggleExpanded,
  onChangeFilters,
  onToggleTheme,
  onToggle3D,
  onTogglePulse,
  onResetCamera,
  onOpenDataManager,
  onOpenIntelCenter,
  pendingIntelCount,
  onOpenSettings,
  onResetFilters,
}: LayerControlPanelProps) {
  const [showCorridors, setShowCorridors] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // 计算当前激活的非默认筛选数量，用于在操作坞徽章中直观提示
  const activeFilterCount = useMemo(() => {
    let count = 0;
    for (const k of STATUS_KEYS) if (!filters.statuses[k]) count++;
    for (const k of SERVICE_TYPES) if (!filters.serviceTypes[k]) count++;
    for (const s of SPEED_TIERS) if (!filters.speeds[s]) count++;
    for (const st of SUB_STAGE_KEYS) if (!filters.subStages[st]) count++;
    count += filters.activeCorridors.length;
    return count;
  }, [filters]);

  const activePreset = useMemo<QuickPresetId | null>(() => {
    if (activeFilterCount === 0) return 'all';
    const onlyHsr =
      filters.serviceTypes.passenger_hsr &&
      !filters.serviceTypes.mixed &&
      !filters.serviceTypes.freight &&
      filters.statuses.operational &&
      filters.statuses.under_construction &&
      filters.statuses.planned &&
      filters.activeCorridors.length === 0;
    if (onlyHsr) return 'hsr_only';

    const onlyFuture =
      !filters.statuses.operational &&
      filters.statuses.under_construction &&
      filters.statuses.planned &&
      filters.serviceTypes.passenger_hsr &&
      filters.serviceTypes.mixed &&
      filters.serviceTypes.freight;
    if (onlyFuture) return 'future';

    const onlyFreight =
      !filters.serviceTypes.passenger_hsr &&
      !filters.serviceTypes.mixed &&
      filters.serviceTypes.freight;
    if (onlyFreight) return 'freight';
    return null;
  }, [activeFilterCount, filters]);

  const applyPreset = (preset: QuickPresetId) => {
    if (preset === 'all') {
      onResetFilters();
      return;
    }
    if (preset === 'hsr_only') {
      onChangeFilters((prev) => ({
        ...DEFAULT_FILTER_STATE,
        timeSliderEnabled: prev.timeSliderEnabled,
        currentYear: prev.currentYear,
        serviceTypes: { passenger_hsr: true, mixed: false, freight: false },
      }));
      return;
    }
    if (preset === 'future') {
      onChangeFilters((prev) => ({
        ...DEFAULT_FILTER_STATE,
        timeSliderEnabled: false,
        currentYear: prev.currentYear,
        statuses: { operational: false, under_construction: true, planned: true },
      }));
      return;
    }
    if (preset === 'freight') {
      onChangeFilters((prev) => ({
        ...DEFAULT_FILTER_STATE,
        timeSliderEnabled: prev.timeSliderEnabled,
        currentYear: prev.currentYear,
        serviceTypes: { passenger_hsr: false, mixed: false, freight: true },
      }));
    }
  };

  const toggleStatus = (status: LineStatus) => {
    onChangeFilters((prev) => ({
      ...prev,
      statuses: { ...prev.statuses, [status]: !prev.statuses[status] },
    }));
  };

  const setOpacity = (status: LineStatus, value: number) => {
    onChangeFilters((prev) => ({
      ...prev,
      opacities: { ...prev.opacities, [status]: value },
    }));
  };

  const toggleSpeed = (speed: SpeedTier) => {
    onChangeFilters((prev) => ({
      ...prev,
      speeds: { ...prev.speeds, [speed]: !prev.speeds[speed] },
    }));
  };

  const toggleServiceType = (svc: ServiceType) => {
    onChangeFilters((prev) => ({
      ...prev,
      serviceTypes: { ...prev.serviceTypes, [svc]: !prev.serviceTypes[svc] },
    }));
  };

  const toggleSubStage = (stage: SubStage) => {
    onChangeFilters((prev) => ({
      ...prev,
      subStages: { ...prev.subStages, [stage]: !prev.subStages[stage] },
    }));
  };

  const toggleCorridor = (corridor: string) => {
    onChangeFilters((prev) => {
      const exists = prev.activeCorridors.includes(corridor);
      return {
        ...prev,
        activeCorridors: exists
          ? prev.activeCorridors.filter((c) => c !== corridor)
          : [...prev.activeCorridors, corridor],
      };
    });
  };

  const clearCorridors = () => {
    onChangeFilters((prev) => ({ ...prev, activeCorridors: [] }));
  };

  return (
    <div className="flex flex-col items-end gap-2.5 max-md:w-full max-md:items-stretch">
      {/* Stitch Top-Right Floating Action Dock */}
      <div className="glass-panel rounded-2xl p-1.5 flex items-center gap-1 whitespace-nowrap max-md:w-full max-md:justify-between max-md:overflow-x-auto max-md:px-1.5 max-md:py-1">
        {/* Segmented 3D / 2D Control */}
        <div
          className="flex items-center rounded-xl p-0.5 bg-[var(--surface-input)] border border-[var(--border-subtle)]"
          role="group"
          aria-label="地图维度切换"
        >
          <button
            type="button"
            onClick={() => {
              if (!settings.enable3D) onToggle3D();
            }}
            aria-pressed={settings.enable3D}
            className={`px-2.5 py-1 rounded-[9px] text-[11px] font-mono-num font-semibold transition-all ${
              settings.enable3D
                ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            3D
          </button>
          <button
            type="button"
            onClick={() => {
              if (settings.enable3D) onToggle3D();
            }}
            aria-pressed={!settings.enable3D}
            className={`px-2.5 py-1 rounded-[9px] text-[11px] font-mono-num font-semibold transition-all ${
              !settings.enable3D
                ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            2D
          </button>
        </div>

        {/* Utility Icon Cluster */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换为素雅纸质地形主题' : '切换为墨蓝夜色主题'}
          aria-label={theme === 'dark' ? '切换浅色纸质主题' : '切换暗色夜色主题'}
          className="p-1.5 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onTogglePulse}
          title={settings.enableDeckPulse ? '关闭在建流光特效' : '开启在建流光特效'}
          aria-label="切换在建流光特效"
          aria-pressed={settings.enableDeckPulse}
          className={`hidden sm:inline-flex p-1.5 rounded-xl transition-colors ${
            settings.enableDeckPulse
              ? 'text-amber-400 bg-amber-500/14'
              : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          title="复位全国全景视角"
          aria-label="复位全国全景视角"
          className="hidden sm:inline-flex p-1.5 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        {/* Filter Drawer Trigger */}
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium flex items-center gap-1.5 transition-all ${
            expanded
              ? 'bg-[var(--surface-hover)] text-[var(--text-primary)] border border-[var(--border-strong)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-transparent'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="max-sm:hidden">筛选图层</span>
          <span className="sm:hidden">筛选</span>
          {activeFilterCount > 0 && (
            <span className="font-mono-num text-[10px] leading-none px-1.5 py-0.5 rounded-full bg-[var(--accent-primary)] text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Railway Intelligence Trigger */}
        <button
          type="button"
          onClick={onOpenIntelCenter}
          title="铁路实时新闻稿件、工程日程与变更提案"
          className="px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          <span className="relative flex items-center">
            <Newspaper className="w-3.5 h-3.5" />
            {pendingIntelCount > 0 && (
              <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
            )}
          </span>
          <span className="hidden md:inline">铁路动态</span>
          {pendingIntelCount > 0 && (
            <span className="font-mono-num text-[10px] leading-none px-1.5 py-0.5 rounded-full bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] font-semibold">
              {pendingIntelCount}
            </span>
          )}
        </button>

        {/* Data Center Trigger */}
        <button
          type="button"
          onClick={onOpenDataManager}
          title="GeoJSON 导入导出与单线精编"
          className="px-2 py-1.5 rounded-xl text-[11.5px] font-medium flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          <Database className="w-3.5 h-3.5" />
          <span className="hidden md:inline">数据</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="底图源（天地图 tk）与 3D 地形设置"
          aria-label="底图源与 3D 地形设置"
          className="p-1.5 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Collapsible Filter Drawer (Desktop floating panel; Mobile bottom sheet) */}
      {expanded && (
        <section
          aria-label="图层筛选与通道叠加面板"
          className="glass-panel-strong rounded-2xl w-[320px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-148px)] flex flex-col overflow-hidden animate-[slideDown_160ms_ease-out] max-md:fixed max-md:inset-x-2.5 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:w-auto max-md:max-h-[64dvh] max-md:z-40"
        >
          <div className="md:hidden w-9 h-1 rounded-full bg-[var(--text-muted)]/35 mx-auto mt-2 shrink-0" />
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                图层筛选与通道叠加
              </span>
            </div>
            <div className="flex items-center gap-1">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-2 py-1 rounded-lg text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  重置
                </button>
              )}
              <button
                type="button"
                onClick={onToggleExpanded}
                aria-label="收起筛选面板"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-4 py-3.5 space-y-4 overflow-y-auto editorial-scroll">
            {/* 0. Quick Presets for 3-Second Onboarding */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                快捷视角预设
              </div>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--surface-input)] border border-[var(--border-subtle)]">
                {(
                  [
                    { id: 'all', label: '全网' },
                    { id: 'hsr_only', label: '仅高铁' },
                    { id: 'future', label: '在建规划' },
                    { id: 'freight', label: '重载货运' },
                  ] as const
                ).map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                        isActive
                          ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1. Construction Status & Opacity */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                建设状态（线型编码）
              </div>
              <div className="space-y-2">
                {STATUS_KEYS.map((status) => {
                  const checked = filters.statuses[status];
                  const opacityPct = Math.round(filters.opacities[status] * 100);
                  return (
                    <div
                      key={status}
                      className={`rounded-xl px-3 py-2 border transition-all ${
                        checked
                          ? 'bg-[var(--surface-elevated)] border-[var(--border-subtle)]'
                          : 'bg-transparent border-[var(--border-subtle)]/50 opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStatus(status)}
                            className="accent-[var(--accent-primary)] rounded cursor-pointer"
                          />
                          <svg width="26" height="6" viewBox="0 0 26 6" aria-hidden="true">
                            <line
                              x1="1"
                              y1="3"
                              x2="25"
                              y2="3"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeDasharray={
                                status === 'operational'
                                  ? undefined
                                  : status === 'under_construction'
                                    ? '6 3.5'
                                    : '1.5 3.5'
                              }
                            />
                          </svg>
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {STATUS_META[status].label}
                          </span>
                        </label>
                        <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                          {opacityPct}%
                        </span>
                      </div>
                      {checked && (
                        <input
                          type="range"
                          min={0.15}
                          max={1}
                          step={0.02}
                          value={filters.opacities[status]}
                          onChange={(e) => setOpacity(status, Number(e.target.value))}
                          aria-label={`${STATUS_META[status].label}不透明度`}
                          className="mt-1.5 w-full h-1 accent-[var(--accent-primary)] cursor-pointer"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Transport Service Type (High-Contrast Check Pills) */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                运输属性（多选）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SERVICE_TYPES.map((svc) => {
                  const active = filters.serviceTypes[svc];
                  const dotColor = SVC_DOT_COLOR[svc];
                  return (
                    <button
                      key={svc}
                      type="button"
                      onClick={() => toggleServiceType(svc)}
                      aria-pressed={active}
                      title={SERVICE_TYPE_META[svc].desc}
                      className={`px-2 py-2 rounded-xl text-[11px] font-medium border flex items-center justify-center gap-1.5 transition-all ${
                        active
                          ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-sm'
                          : 'bg-transparent border-[var(--border-subtle)]/50 text-[var(--text-muted)] opacity-50 hover:opacity-80'
                      }`}
                      style={
                        active
                          ? { borderColor: `${dotColor}80`, boxShadow: `inset 0 0 0 1px ${dotColor}22` }
                          : undefined
                      }
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: active ? dotColor : 'transparent',
                          border: active ? 'none' : `1.5px solid ${dotColor}66`,
                        }}
                      >
                        {active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                      </span>
                      <span className="truncate">{SERVICE_TYPE_META[svc].shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Design Speed Tiers (Stitch Pill Chips) */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                设计时速等级（km/h）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SPEED_TIERS.map((spd) => {
                  const active = filters.speeds[spd];
                  const col = getSpeedColor(spd, theme);
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => toggleSpeed(spd)}
                      aria-pressed={active}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono-num font-medium flex items-center gap-1.5 border transition-all ${
                        active
                          ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                          : 'bg-transparent border-[var(--border-subtle)]/50 text-[var(--text-muted)] opacity-45 hover:opacity-80'
                      }`}
                      style={active ? { borderColor: `${col}88` } : undefined}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: col,
                          boxShadow: active ? `0 0 6px ${col}99` : 'none',
                        }}
                      />
                      <span>{spd}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Multi-Select Eight Vertical & Eight Horizontal Corridors */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowCorridors((v) => !v)}
                  className="text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                >
                  <span>八纵八横与路网通道（可多选叠加）</span>
                  {showCorridors ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                {filters.activeCorridors.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCorridors}
                    className="text-[10px] text-[var(--accent-primary)] hover:underline"
                  >
                    清空 ({filters.activeCorridors.length})
                  </button>
                )}
              </div>

              {showCorridors && (
                <div className="space-y-2.5">
                  {CORRIDOR_GROUPS.map((grp) => (
                    <div key={grp.group} className="space-y-1">
                      <div className="text-[10px] text-[var(--text-muted)]/85">{grp.group}</div>
                      <div className="flex flex-wrap gap-1">
                        {grp.items.map((corridor) => {
                          const count = topology.linesByCorridor.get(corridor)?.length ?? 0;
                          if (count === 0) return null;
                          const isSelected = filters.activeCorridors.includes(corridor);
                          return (
                            <button
                              key={corridor}
                              type="button"
                              onClick={() => toggleCorridor(corridor)}
                              aria-pressed={isSelected}
                              className={`px-2 py-1 rounded-lg text-[10.5px] border transition-all flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-[var(--accent-primary)] text-white border-transparent font-medium shadow-sm'
                                  : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span>{corridor}</span>
                              <span
                                className={`font-mono-num text-[9.5px] ${
                                  isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Collapsible 6 Sub-Stages */}
            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full flex items-center justify-between text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <span>细分建设阶段（6 阶段）</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-2 space-y-1.5">
                  {filters.timeSliderEnabled && (
                    <p className="text-[10px] text-amber-400">
                      时间轴演进开启时，阶段状态由所选年份自动接管。
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    {SUB_STAGE_KEYS.map((stage) => {
                      const active = filters.subStages[stage];
                      return (
                        <button
                          key={stage}
                          type="button"
                          disabled={filters.timeSliderEnabled}
                          onClick={() => toggleSubStage(stage)}
                          aria-pressed={active}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] border text-left transition-all disabled:opacity-40 ${
                            active
                              ? 'bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text-primary)] font-medium'
                              : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-muted)] opacity-55'
                          }`}
                        >
                          {SUB_STAGE_META[stage].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
});
