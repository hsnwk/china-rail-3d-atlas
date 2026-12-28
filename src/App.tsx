import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Minus, Compass, CheckCircle2 } from 'lucide-react';
import { DEFAULT_FILTER_STATE, getSpeedColor, STATUS_META } from './config/theme';
import { BUILTIN_LINES_GEOJSON } from './data/lines';
import { BUILTIN_STATIONS_GEOJSON } from './data/stations';
import { HsrMapCanvas, type HsrMapHandle } from './components/HsrMapCanvas';
import { SearchBar, type SearchBarHandle } from './components/SearchBar';
import { MileageStatsBar } from './components/MileageStatsBar';
import { LayerControlPanel } from './components/LayerControlPanel';
import { StationCard } from './components/StationCard';
import { LineDetailDrawer } from './components/LineDetailDrawer';
import { TimeSliderBar } from './components/TimeSliderBar';
import { DataManagerModal } from './components/DataManagerModal';
import { MapSettingsModal } from './components/MapSettingsModal';
import { IntelCenterDrawer } from './components/IntelCenterDrawer';
import {
  clearAllDatasetsFromIdb,
  loadDatasetFromIdb,
  loadMapSettings,
  loadThemePreference,
  saveDatasetToIdb,
  saveMapSettings,
  saveThemePreference,
} from './utils/storage';
import { buildTopologyIndex, computeMileageStats } from './utils/topology';
import type {
  FilterState,
  HsrLineFeature,
  HsrLinesGeoJSON,
  HsrStationFeature,
  HsrStationsGeoJSON,
  MapSettings,
  ThemeMode,
} from './types/hsr';
import type { IntelPayload, IntelSettings } from './types/intel';

export default function App() {
  const mapRef = useRef<HsrMapHandle | null>(null);
  const searchRef = useRef<SearchBarHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [settings, setSettings] = useState<MapSettings>(() => loadMapSettings());
  const [filters, setFilters] = useState<FilterState>(() => ({ ...DEFAULT_FILTER_STATE }));

  const [lines, setLines] = useState<HsrLinesGeoJSON>(BUILTIN_LINES_GEOJSON);
  const [stations, setStations] = useState<HsrStationsGeoJSON>(BUILTIN_STATIONS_GEOJSON);
  const [detailStations, setDetailStations] = useState<HsrStationsGeoJSON | null>(null);
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [hasCustomStations, setHasCustomStations] = useState(false);
  const [loadingNational, setLoadingNational] = useState(true);

  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);

  // Stitch default: filter drawer collapsed so 85%+ map canvas stays unobstructed
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showIntelDrawer, setShowIntelDrawer] = useState(false);
  const [intel, setIntel] = useState<IntelPayload | null>(null);
  const [intelLoading, setIntelLoading] = useState(false);
  const [intelSyncing, setIntelSyncing] = useState(false);
  const [intelError, setIntelError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [cameraInfo, setCameraInfo] = useState({ zoom: 4.15, pitch: 40, bearing: -6 });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Sync theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveThemePreference(theme);
  }, [theme]);

  // Global keyboard shortcuts: '/' focus search, 'Escape' close topmost overlay/selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !inEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        requestAnimationFrame(() => searchRef.current?.focus());
        return;
      }

      if (e.key === 'Escape') {
        if (showSettingsModal) {
          setShowSettingsModal(false);
        } else if (showDataModal) {
          setShowDataModal(false);
        } else if (showIntelDrawer) {
          setShowIntelDrawer(false);
        } else if (selectedLineId) {
          setSelectedLineId(null);
        } else if (showFilterDrawer) {
          setShowFilterDrawer(false);
        } else if (selectedStationId) {
          setSelectedStationId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSettingsModal,
    showDataModal,
    showIntelDrawer,
    showFilterDrawer,
    selectedLineId,
    selectedStationId,
  ]);

  // Hydrate persisted custom GeoJSON from IndexedDB, or load full national 100-400 km/h network
  useEffect(() => {
    let active = true;
    const DATA_VERSION = '2026-12-28-v4';
    const prevVer = localStorage.getItem('china-hsr-atlas-data-version');
    const clearStale = prevVer !== DATA_VERSION
      ? clearAllDatasetsFromIdb().then(() => localStorage.setItem('china-hsr-atlas-data-version', DATA_VERSION)).catch(() => {})
      : Promise.resolve();

    clearStale.then(() =>
      Promise.all([
        loadDatasetFromIdb<HsrLinesGeoJSON>('lines'),
        loadDatasetFromIdb<HsrStationsGeoJSON>('stations'),
      ])
    ).then(async ([savedLines, savedStations]) => {
      if (!active) return;
      if (savedLines && savedStations) {
        setLines(savedLines);
        setStations(savedStations);
        setIsCustomDataset(true);
        setHasCustomStations(true);
        setLoadingNational(false);
        return;
      }

      try {
        const [linesRes, stationsRes] = await Promise.all([
          savedLines ? Promise.resolve(null) : fetch('/data/china-rail-full.geojson'),
          savedStations ? Promise.resolve(null) : fetch('/data/china-stations-core.geojson'),
        ]);
        const loadedLines =
          savedLines ?? (linesRes?.ok ? ((await linesRes.json()) as HsrLinesGeoJSON) : null);
        const loadedStations =
          savedStations ??
          (stationsRes?.ok ? ((await stationsRes.json()) as HsrStationsGeoJSON) : null);
        if (!active) return;
        if (loadedLines) setLines(loadedLines);
        if (loadedStations) setStations(loadedStations);
        if (savedLines || savedStations) setIsCustomDataset(true);
        if (savedStations) setHasCustomStations(true);
      } catch (err) {
        console.warn('[Atlas] Fallback to built-in core dataset:', err);
      } finally {
        if (active) setLoadingNational(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const parseJsonResponse = async <T,>(res: Response): Promise<T> => {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new Error('STATIC_HTML_RESPONSE');
    }
    return (await res.json()) as T;
  };

  // Load live intelligence state from /api/intel (local Node or EdgeOne Edge Function), with graceful static snapshot fallback
  const fetchIntelState = useCallback(async () => {
    setIntelLoading(true);
    setIntelError(null);
    try {
      const res = await fetch('/api/intel');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await parseJsonResponse<IntelPayload>(res);
      setIntel(data);
    } catch {
      try {
        const snapRes = await fetch('/data/intel-snapshot.json');
        if (snapRes.ok) {
          const snapData = await parseJsonResponse<IntelPayload>(snapRes);
          setIntel(snapData);
          return;
        }
      } catch {
        // ignore fallback error
      }
      setIntelError('当前为纯静态模式，未能连接实时情报后端');
    } finally {
      setIntelLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchIntelState();
  }, [fetchIntelState]);

  const handleSyncIntelNow = useCallback(async () => {
    setIntelSyncing(true);
    setIntelError(null);
    try {
      const res = await fetch('/api/intel/sync', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await parseJsonResponse<IntelPayload>(res);
      setIntel(data);
      const pending = (data.proposals ?? []).filter((p) => p.status === 'pending').length;
      showToast(`已同步最新铁路动态 · 收录 ${data.news.length} 篇稿件，待审变更 ${pending} 条`);
    } catch (e) {
      if (e instanceof Error && e.message === 'STATIC_HTML_RESPONSE') {
        setIntelError(
          '当前访问的是纯静态快照页（无云端检索接口），请改用实时云端版地址 https://china-rail-live.edgeone.dev/ 进行实时更新。'
        );
      } else {
        setIntelError(`联网检索失败：${e instanceof Error ? e.message : String(e)}`);
      }
    } finally {
      setIntelSyncing(false);
    }
  }, [showToast]);

  const handleApplyProposal = useCallback(
    async (proposalId: string) => {
      const targetProp = intel?.proposals.find((p) => p.id === proposalId);
      try {
        const res = await fetch('/api/intel/apply-proposal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proposalId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await parseJsonResponse<{
          ok: boolean;
          updatedFeature?: HsrLineFeature | null;
          intel?: IntelPayload;
        }>(res);
        if (data.intel) setIntel(data.intel);
        if (data.updatedFeature) {
          const feat = data.updatedFeature;
          setLines((prev) => ({
            ...prev,
            features: prev.features.map((f) =>
              f.properties.line_id === feat.properties.line_id ? feat : f
            ),
          }));
          showToast(`已采纳入图：${feat.properties.name}`);
        }
      } catch {
        // Stateless cloud Edge Function fallback: apply directly to map & persist in local IndexedDB
        if (!targetProp) {
          setIntelError('未找到对应变更提案');
          return;
        }
        setIntel((prev) =>
          prev
            ? {
                ...prev,
                proposals: prev.proposals.map((p) =>
                  p.id === proposalId ? { ...p, status: 'applied' } : p
                ),
              }
            : prev
        );
        if (targetProp.line_id && targetProp.proposal_type === 'stage_upgrade') {
          setLines((prev) => {
            const next: HsrLinesGeoJSON = {
              ...prev,
              features: prev.features.map((f) => {
                if (f.properties.line_id !== targetProp.line_id) return f;
                return {
                  ...f,
                  properties: {
                    ...f.properties,
                    status: targetProp.proposed_status,
                    sub_stage: targetProp.proposed_sub_stage,
                    open_year: targetProp.proposed_open_year ?? f.properties.open_year,
                    operating_speed:
                      targetProp.proposed_status === 'operational'
                        ? f.properties.operating_speed ?? f.properties.design_speed
                        : f.properties.operating_speed,
                    notes: `${targetProp.proposed_note}（来源：${targetProp.evidence_source}）`,
                  },
                };
              }),
            };
            void saveDatasetToIdb('lines', next);
            return next;
          });
          setIsCustomDataset(true);
          showToast(`已在当前设备采纳入图：${targetProp.line_name}`);
        } else {
          showToast(`已标记收录：${targetProp.line_name}`);
        }
      }
    },
    [intel, showToast]
  );

  const handleDismissProposal = useCallback(
    async (proposalId: string) => {
      try {
        const res = await fetch('/api/intel/dismiss-proposal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proposalId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await parseJsonResponse<{ intel?: IntelPayload }>(res);
        if (data.intel) setIntel(data.intel);
        showToast('已忽略该变更提案');
      } catch {
        setIntel((prev) =>
          prev
            ? {
                ...prev,
                proposals: prev.proposals.map((p) =>
                  p.id === proposalId ? { ...p, status: 'dismissed' } : p
                ),
              }
            : prev
        );
        showToast('已在当前设备忽略该变更提案');
      }
    },
    [showToast]
  );

  const handleSaveIntelSettings = useCallback(
    async (patch: Partial<IntelSettings>) => {
      try {
        const res = await fetch('/api/intel/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { settings?: IntelSettings };
        if (data.settings) {
          setIntel((prev) => (prev ? { ...prev, settings: data.settings! } : prev));
          showToast('情报同步设置已保存');
        }
      } catch {
        // ignore
      }
    },
    [showToast]
  );

  // Lazy-load county/along-line stations (never blocked by line-only edits/proposals!)
  const detailLoadedRef = useRef(false);
  const handleRequestDetailStations = useCallback(() => {
    if (detailLoadedRef.current || hasCustomStations) return;
    detailLoadedRef.current = true;
    fetch('/data/china-stations-detail.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((fc: HsrStationsGeoJSON | null) => {
        if (fc) setDetailStations(fc);
      })
      .catch(() => {
        detailLoadedRef.current = false;
      });
  }, [hasCustomStations]);

  // Also silently pre-warm detail stations shortly after initial render so line drawers always list every station
  useEffect(() => {
    if (loadingNational || hasCustomStations || detailLoadedRef.current) return;
    const t = window.setTimeout(() => handleRequestDetailStations(), 900);
    return () => window.clearTimeout(t);
  }, [loadingNational, hasCustomStations, handleRequestDetailStations]);

  const combinedStations = useMemo<HsrStationsGeoJSON>(() => {
    if (!detailStations) return stations;
    return {
      ...stations,
      features: [...stations.features, ...detailStations.features],
    };
  }, [stations, detailStations]);

  const topology = useMemo(() => buildTopologyIndex(lines, combinedStations), [lines, combinedStations]);

  const pendingIntelCount = useMemo(
    () => (intel?.proposals ?? []).filter((p) => p.status === 'pending').length,
    [intel]
  );

  const mileageStats = useMemo(() => computeMileageStats(lines, filters), [lines, filters]);

  const selectedLine = selectedLineId ? topology.lineById.get(selectedLineId) ?? null : null;
  const hoveredLine = hoveredLineId ? topology.lineById.get(hoveredLineId) ?? null : null;
  const selectedStation = selectedStationId
    ? topology.stationById.get(selectedStationId) ?? null
    : null;
  const passingLinesForSelectedStation = selectedStationId
    ? topology.linesByStationId.get(selectedStationId) ?? []
    : [];

  const handleToggleTheme = () => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  };

  const handleSaveSettings = (next: MapSettings) => {
    setSettings(next);
    saveMapSettings(next);
    showToast('底图与 3D 地形设置已应用');
  };

  const handleToggle3D = () => {
    setSettings((prev) => {
      const next = { ...prev, enable3D: !prev.enable3D };
      saveMapSettings(next);
      mapRef.current?.toggle3DCamera(next.enable3D);
      return next;
    });
  };

  const handleTogglePulse = () => {
    setSettings((prev) => {
      const next = { ...prev, enableDeckPulse: !prev.enableDeckPulse };
      saveMapSettings(next);
      return next;
    });
  };

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.innerWidth < 768;

  const handlePickLine = useCallback((line: HsrLineFeature) => {
    setShowIntelDrawer(false);
    setShowFilterDrawer(false);
    if (isMobileViewport()) setSelectedStationId(null);
    setSelectedLineId(line.properties.line_id);
    mapRef.current?.flyToLine(line);
  }, []);

  const handleFocusLineById = useCallback(
    (lineId: string) => {
      const target = topology.lineById.get(lineId);
      if (!target) return;
      if (isMobileViewport()) setSelectedStationId(null);
      setSelectedLineId(lineId);
      setShowIntelDrawer(false);
      setShowFilterDrawer(false);
      mapRef.current?.flyToLine(target);
    },
    [topology]
  );

  const handlePickStation = useCallback((station: HsrStationFeature) => {
    if (isMobileViewport()) {
      setSelectedLineId(null);
      setShowIntelDrawer(false);
      setShowFilterDrawer(false);
    }
    setSelectedStationId(station.properties.station_id);
    mapRef.current?.flyToStation(station);
  }, []);

  const handleReplaceLines = (next: HsrLinesGeoJSON) => {
    setLines(next);
    setIsCustomDataset(true);
    setSelectedLineId(null);
    void saveDatasetToIdb('lines', next);
    showToast(`已载入自定义线路数据集（${next.features.length} 条）`);
  };

  const handleReplaceStations = (next: HsrStationsGeoJSON) => {
    setStations(next);
    setDetailStations(null);
    setIsCustomDataset(true);
    setHasCustomStations(true);
    setSelectedStationId(null);
    void saveDatasetToIdb('stations', next);
    showToast(`已载入自定义车站数据集（${next.features.length} 座）`);
  };

  const handleUpdateLine = (updated: HsrLineFeature) => {
    setLines((prev) => {
      const next: HsrLinesGeoJSON = {
        ...prev,
        features: prev.features.map((f) =>
          f.properties.line_id === updated.properties.line_id ? updated : f
        ),
      };
      void saveDatasetToIdb('lines', next);
      return next;
    });
    setIsCustomDataset(true);
    showToast(`已保存线路修订：${updated.properties.name}`);
  };

  const handleResetBuiltin = () => {
    setIsCustomDataset(false);
    setHasCustomStations(false);
    detailLoadedRef.current = false;
    setSelectedLineId(null);
    setSelectedStationId(null);
    void clearAllDatasetsFromIdb();
    setLoadingNational(true);
    Promise.all([
      fetch('/data/china-rail-full.geojson').then((r) => (r.ok ? r.json() : BUILTIN_LINES_GEOJSON)),
      fetch('/data/china-stations-core.geojson').then((r) =>
        r.ok ? r.json() : BUILTIN_STATIONS_GEOJSON
      ),
    ])
      .then(([fullLines, coreStations]) => {
        setLines(fullLines as HsrLinesGeoJSON);
        setStations(coreStations as HsrStationsGeoJSON);
        setDetailStations(null);
        detailLoadedRef.current = false;
        showToast('已恢复内置全量国铁路网数据');
      })
      .finally(() => setLoadingNational(false));
  };

  const rightPanelOpen = showFilterDrawer || showIntelDrawer || Boolean(selectedLine);
  const anyMobileSheetOpen = rightPanelOpen || Boolean(selectedStation);

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[var(--surface-canvas)]">
      {/* Fullscreen 3D Holographic Map Canvas */}
      <HsrMapCanvas
        ref={mapRef}
        lines={lines}
        stations={stations}
        detailStations={detailStations}
        filters={filters}
        theme={theme}
        settings={settings}
        selectedLineId={selectedLineId}
        hoveredLineId={hoveredLineId}
        selectedStationId={selectedStationId}
        rightPanelOpen={rightPanelOpen}
        onSelectLine={(id) => {
          if (id) {
            setShowIntelDrawer(false);
            setShowFilterDrawer(false);
            if (isMobileViewport()) setSelectedStationId(null);
          }
          setSelectedLineId(id);
          if (id) {
            const target = topology.lineById.get(id);
            if (target) mapRef.current?.flyToLine(target);
          }
        }}
        onHoverLine={setHoveredLineId}
        onSelectStation={(id) => {
          if (id && isMobileViewport()) {
            setSelectedLineId(null);
            setShowIntelDrawer(false);
            setShowFilterDrawer(false);
          }
          setSelectedStationId(id);
          if (id) {
            const target = topology.stationById.get(id);
            if (target) mapRef.current?.flyToStation(target);
          }
        }}
        onCameraChange={setCameraInfo}
        onRequestDetailStations={handleRequestDetailStations}
      />

      {/* Top-Left Stitch Floating Command Island (Fused Brand + Search + KPI) */}
      <div className="fixed top-4 left-4 z-30 flex flex-col gap-2.5 pointer-events-none max-md:left-2.5 max-md:right-2.5 max-md:top-[max(0.65rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex flex-col gap-2.5">
          {/* Fused Brand & Command Search Card (higher stacking context so search dropdown sits above KPI card) */}
          <div className="relative z-30 glass-panel rounded-2xl p-3 max-md:p-2.5 w-[min(336px,calc(100vw-1.25rem))] max-md:w-full space-y-2.5 max-md:space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] shrink-0 shadow-[0_0_8px_rgba(230,83,65,0.75)]" />
                <h1 className="text-[13.5px] max-md:text-[13px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate">
                  中国铁路全息立体路网图谱
                </h1>
              </div>
              <span className="hidden md:inline text-[10px] font-mono-num tracking-wider uppercase text-[var(--text-muted)] shrink-0">
                {loadingNational ? 'LOADING...' : '3D ATLAS'}
              </span>
              <span className="md:hidden text-[10.5px] font-mono-num text-[var(--text-secondary)] shrink-0">
                {loadingNational
                  ? '载入中...'
                  : `${Math.round(mileageStats.operationalKm).toLocaleString()} km`}
              </span>
            </div>

            <SearchBar
              ref={searchRef}
              lines={lines}
              stations={combinedStations}
              theme={theme}
              embedded
              onPickLine={handlePickLine}
              onPickStation={handlePickStation}
            />
          </div>

          {!selectedStation && (
            <div className="relative z-10 hidden sm:block">
              <MileageStatsBar
                stats={mileageStats}
                activeCorridors={filters.activeCorridors}
                timeSliderEnabled={filters.timeSliderEnabled}
                currentYear={filters.currentYear}
                isCustomDataset={isCustomDataset}
              />
            </div>
          )}
        </div>

        {/* Station Reverse-Lookup Card */}
        {selectedStation && (
          <div className="pointer-events-auto">
            <StationCard
              station={selectedStation}
              passingLines={passingLinesForSelectedStation}
              theme={theme}
              hoveredLineId={hoveredLineId}
              selectedLineId={selectedLineId}
              onClose={() => setSelectedStationId(null)}
              onHoverLine={setHoveredLineId}
              onSelectLine={(line) => handlePickLine(line)}
            />
          </div>
        )}
      </div>

      {/* Top-Center Toast OR Hover Line Pill */}
      {toastMsg ? (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-[slideDown_150ms_ease-out]">
          <div className="glass-panel-strong rounded-full px-4 py-2 flex items-center gap-2 text-xs text-[var(--text-primary)] shadow-xl border border-emerald-500/35">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        </div>
      ) : (
        hoveredLine && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none hidden lg:block">
            <div className="glass-panel-strong rounded-full px-4 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: getSpeedColor(hoveredLine.properties.design_speed, theme),
                }}
              />
              <span className="font-semibold text-[var(--text-primary)]">
                {hoveredLine.properties.name}
              </span>
              <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                {hoveredLine.properties.design_speed} km/h
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {STATUS_META[hoveredLine.properties.status].label} ·{' '}
                {hoveredLine.properties.length_km} km
              </span>
            </div>
          </div>
        )
      )}

      {/* Top-Right Stitch Floating Action Dock + Contextual Drawer */}
      <div className="fixed top-4 right-4 z-30 flex flex-col items-end gap-2.5 pointer-events-none max-md:top-[calc(max(0.65rem,env(safe-area-inset-top))+92px)] max-md:right-2.5 max-md:left-2.5 max-md:items-stretch">
        <div className="pointer-events-auto max-md:flex max-md:justify-start">
          <LayerControlPanel
            filters={filters}
            theme={theme}
            settings={settings}
            topology={topology}
            expanded={showFilterDrawer && !showIntelDrawer && !selectedLine}
            onToggleExpanded={() => {
              setShowIntelDrawer(false);
              setSelectedLineId(null);
              if (isMobileViewport()) setSelectedStationId(null);
              setShowFilterDrawer((v) => !v);
            }}
            onChangeFilters={setFilters}
            onToggleTheme={handleToggleTheme}
            onToggle3D={handleToggle3D}
            onTogglePulse={handleTogglePulse}
            onResetCamera={() => mapRef.current?.resetCamera()}
            onOpenDataManager={() => setShowDataModal(true)}
            onOpenIntelCenter={() => {
              setShowFilterDrawer(false);
              setSelectedLineId(null);
              if (isMobileViewport()) setSelectedStationId(null);
              setShowIntelDrawer((v) => !v);
              if (!intel) void fetchIntelState();
            }}
            pendingIntelCount={pendingIntelCount}
            onOpenSettings={() => setShowSettingsModal(true)}
            onResetFilters={() => setFilters({ ...DEFAULT_FILTER_STATE })}
          />
        </div>

        {showIntelDrawer && (
          <div className="pointer-events-auto">
            <IntelCenterDrawer
              intel={intel}
              loading={intelLoading}
              syncing={intelSyncing}
              errorMsg={intelError}
              theme={theme}
              onSyncNow={handleSyncIntelNow}
              onApplyProposal={handleApplyProposal}
              onDismissProposal={handleDismissProposal}
              onSaveIntelSettings={handleSaveIntelSettings}
              onFocusLineById={handleFocusLineById}
              onClose={() => setShowIntelDrawer(false)}
            />
          </div>
        )}

        {!showIntelDrawer && selectedLine && (
          <div className="pointer-events-auto">
            <LineDetailDrawer
              line={selectedLine}
              topology={topology}
              theme={theme}
              onClose={() => setSelectedLineId(null)}
              onFocusLine={(l) => mapRef.current?.flyToLine(l)}
              onSelectStation={(st) => handlePickStation(st)}
            />
          </div>
        )}
      </div>

      {/* Bottom-Right Stitch Unified Vertical Control Stack */}
      <div className="fixed bottom-16 right-4 z-10 hidden sm:flex flex-col glass-panel rounded-2xl p-1 gap-0.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title="放大视图"
          aria-label="放大视图"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="h-px mx-1.5 bg-[var(--border-subtle)]" />
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title="缩小视图"
          aria-label="缩小视图"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
        >
          <Minus className="w-4 h-4" />
        </button>
        <div className="h-px mx-1.5 bg-[var(--border-subtle)]" />
        <button
          type="button"
          onClick={() => mapRef.current?.resetCamera()}
          title="复位全国全景视角"
          aria-label="复位全国全景视角"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom-Center Stitch Floating Legend & Time Slider Pill */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:w-[calc(100vw-1.25rem)] ${
          anyMobileSheetOpen ? 'max-md:hidden' : ''
        }`}
      >
        <TimeSliderBar
          enabled={filters.timeSliderEnabled}
          year={filters.currentYear}
          theme={theme}
          cameraZoom={cameraInfo.zoom}
          cameraPitch={cameraInfo.pitch}
          onToggleEnabled={() =>
            setFilters((prev) => ({
              ...prev,
              timeSliderEnabled: !prev.timeSliderEnabled,
            }))
          }
          onChangeYear={(y) =>
            setFilters((prev) => ({
              ...prev,
              currentYear: y,
            }))
          }
        />
      </div>

      {/* Data Management & Hot-Swap Modal */}
      {showDataModal && (
        <DataManagerModal
          lines={lines}
          stations={stations}
          isCustomDataset={isCustomDataset}
          onReplaceLines={handleReplaceLines}
          onReplaceStations={handleReplaceStations}
          onUpdateLine={handleUpdateLine}
          onResetBuiltin={handleResetBuiltin}
          onClose={() => setShowDataModal(false)}
        />
      )}

      {/* Map Basemap & DEM Terrain Settings Modal */}
      {showSettingsModal && (
        <MapSettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}
