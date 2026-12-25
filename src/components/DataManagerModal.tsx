import { useMemo, useState } from 'react';
import {
  X,
  Upload,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Database,
  Search,
} from 'lucide-react';
import { STATUS_META, SUB_STAGE_META, SPEED_TIERS } from '../config/theme';
import { downloadJsonFile } from '../utils/storage';
import { validateLinesGeoJSON, validateStationsGeoJSON } from '../utils/topology';
import type {
  HsrLineFeature,
  HsrLinesGeoJSON,
  HsrStationsGeoJSON,
  LineStatus,
  SpeedTier,
  SubStage,
} from '../types/hsr';

interface DataManagerModalProps {
  lines: HsrLinesGeoJSON;
  stations: HsrStationsGeoJSON;
  isCustomDataset: boolean;
  onReplaceLines: (next: HsrLinesGeoJSON) => void;
  onReplaceStations: (next: HsrStationsGeoJSON) => void;
  onUpdateLine: (updated: HsrLineFeature) => void;
  onResetBuiltin: () => void;
  onClose: () => void;
}

const SUB_STAGE_OPTIONS: SubStage[] = [
  'operational',
  'joint_testing',
  'under_construction',
  'preliminary_design',
  'feasibility_approved',
  'long_term_plan',
];

export function DataManagerModal({
  lines,
  stations,
  isCustomDataset,
  onReplaceLines,
  onReplaceStations,
  onUpdateLine,
  onResetBuiltin,
  onClose,
}: DataManagerModalProps) {
  const [tab, setTab] = useState<'io' | 'edit'>('io');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedLineId, setSelectedLineId] = useState<string>(
    lines.features[0]?.properties.line_id ?? ''
  );
  const [lineSearch, setLineSearch] = useState('');

  const filteredLinesForEdit = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    const list = q
      ? lines.features.filter(
          (f) =>
            f.properties.name.toLowerCase().includes(q) ||
            f.properties.corridors.some((c) => c.toLowerCase().includes(q)) ||
            String(f.properties.design_speed).includes(q)
        )
      : lines.features;
    return list.slice(0, 60);
  }, [lines.features, lineSearch]);

  const currentLine = lines.features.find((f) => f.properties.line_id === selectedLineId);

  const [editStatus, setEditStatus] = useState<LineStatus>(
    currentLine?.properties.status ?? 'operational'
  );
  const [editSubStage, setEditSubStage] = useState<SubStage>(
    currentLine?.properties.sub_stage ?? 'operational'
  );
  const [editSpeed, setEditSpeed] = useState<SpeedTier>(
    currentLine?.properties.design_speed ?? 350
  );
  const [editStartYear, setEditStartYear] = useState<string>(
    currentLine?.properties.start_year?.toString() ?? ''
  );
  const [editOpenYear, setEditOpenYear] = useState<string>(
    currentLine?.properties.open_year?.toString() ?? ''
  );
  const [editNotes, setEditNotes] = useState<string>(currentLine?.properties.notes ?? '');

  const loadLineIntoForm = (lineId: string) => {
    setSelectedLineId(lineId);
    const target = lines.features.find((f) => f.properties.line_id === lineId);
    if (!target) return;
    setEditStatus(target.properties.status);
    setEditSubStage(target.properties.sub_stage);
    setEditSpeed(target.properties.design_speed);
    setEditStartYear(target.properties.start_year?.toString() ?? '');
    setEditOpenYear(target.properties.open_year?.toString() ?? '');
    setEditNotes(target.properties.notes);
    setFeedback(null);
  };

  const handleFileUpload = async (
    kind: 'lines' | 'stations',
    file: File | undefined
  ) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;

      if (kind === 'lines') {
        const res = validateLinesGeoJSON(parsed);
        if (!res.ok || !res.data) {
          setFeedback({ type: 'err', text: `lines.geojson 校验失败：${res.errors.join('；')}` });
          return;
        }
        onReplaceLines(res.data);
        setFeedback({
          type: 'ok',
          text: `已热替换线路数据（${res.data.features.length} 条区段），并自动持久化至本地 IndexedDB。`,
        });
      } else {
        const res = validateStationsGeoJSON(parsed);
        if (!res.ok || !res.data) {
          setFeedback({ type: 'err', text: `stations.geojson 校验失败：${res.errors.join('；')}` });
          return;
        }
        onReplaceStations(res.data);
        setFeedback({
          type: 'ok',
          text: `已热替换站点数据（${res.data.features.length} 座站点），拓扑反查索引已自动重建。`,
        });
      }
    } catch (e) {
      setFeedback({
        type: 'err',
        text: `解析 JSON 失败：${e instanceof Error ? e.message : String(e)}`,
      });
    }
  };

  const handleSaveEdit = () => {
    if (!currentLine) return;
    const startYear = editStartYear.trim() ? Number(editStartYear) : null;
    const openYear = editOpenYear.trim() ? Number(editOpenYear) : null;

    if (startYear !== null && Number.isNaN(startYear)) {
      setFeedback({ type: 'err', text: '开工年份必须为数字或留空' });
      return;
    }
    if (openYear !== null && Number.isNaN(openYear)) {
      setFeedback({ type: 'err', text: '通车年份必须为数字或留空' });
      return;
    }

    const updated: HsrLineFeature = {
      ...currentLine,
      properties: {
        ...currentLine.properties,
        status: editStatus,
        sub_stage: editSubStage,
        design_speed: editSpeed,
        start_year: startYear,
        open_year: openYear,
        notes: editNotes,
      },
    };
    onUpdateLine(updated);
    setFeedback({
      type: 'ok',
      text: `已实时更新「${updated.properties.name}」并同步至地图与 IndexedDB。`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="glass-panel-strong rounded-2xl w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                路网数据管理与热更新中心
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                数据与视图严格解耦 · 支持 GeoJSON 热替换、在线状态修订与 IndexedDB 持久化
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              setTab('io');
              setFeedback(null);
            }}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'io'
                ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            GeoJSON 导入 / 导出
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('edit');
              setFeedback(null);
            }}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'edit'
                ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            单条线路在线精编
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto editorial-scroll space-y-4">
          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/12 border-rose-500/30 text-rose-300'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {tab === 'io' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Lines card */}
                <div className="rounded-xl p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      线路区段数据（lines.geojson）
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
                      当前已加载 {lines.features.length} 条工程区段
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 cursor-pointer px-3 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-medium text-center hover:brightness-110 transition">
                      <span>上传替换 JSON</span>
                      <input
                        type="file"
                        accept=".json,.geojson"
                        className="hidden"
                        onChange={(e) => handleFileUpload('lines', e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => downloadJsonFile('lines.geojson', lines)}
                      className="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      导出
                    </button>
                  </div>
                </div>

                {/* Stations card */}
                <div className="rounded-xl p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      高铁枢纽数据（stations.geojson）
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
                      当前已加载 {stations.features.length} 座车站节点
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 cursor-pointer px-3 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-medium text-center hover:brightness-110 transition">
                      <span>上传替换 JSON</span>
                      <input
                        type="file"
                        accept=".json,.geojson"
                        className="hidden"
                        onChange={(e) => handleFileUpload('stations', e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => downloadJsonFile('stations.geojson', stations)}
                      className="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      导出
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">
                  多对多拓扑自动关联机制
                </div>
                <p>
                  仅需在 <code>lines.geojson</code> 每条区段的{' '}
                  <code>properties.station_ids</code> 中按顺序列出经过站点的{' '}
                  <code>station_id</code>，导入后引擎会自动重建全网站点反查索引，无需在{' '}
                  <code>stations.geojson</code> 中重复维护线路列表。
                </p>
                <p>
                  全量全国扩展可直接使用仓库内置的 <code>scripts/sync_osm_hsr.py</code>{' '}
                  从 OpenStreetMap Overpass API 抓取最新铁路轨迹并导出标准 GeoJSON。
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-muted)]">
                  存储状态：{isCustomDataset ? '已启用本地 IndexedDB 自定义数据集' : '内置高精度示范数据集'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetBuiltin();
                    setFeedback({ type: 'ok', text: '已恢复内置高精度示范数据集并清空本地覆盖。' });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  恢复内置示范数据
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                    搜索并选择要修订的线路区段（共 {lines.features.length} 条）
                  </label>
                  {currentLine && (
                    <span className="text-[10.5px] font-medium text-[var(--accent-primary)] truncate max-w-[240px]">
                      当前：{currentLine.properties.name}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-[var(--surface-input)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-primary)]/70">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <input
                    type="text"
                    value={lineSearch}
                    onChange={(e) => setLineSearch(e.target.value)}
                    placeholder="输入线路名、通道或时速筛选（如 郑渝 / 沿江 / 350）"
                    className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                  />
                  {lineSearch && (
                    <button
                      type="button"
                      onClick={() => setLineSearch('')}
                      aria-label="清空线路搜索"
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="max-h-36 overflow-y-auto editorial-scroll rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] divide-y divide-[var(--border-subtle)]/60">
                  {filteredLinesForEdit.length === 0 ? (
                    <div className="px-3 py-4 text-center text-[11px] text-[var(--text-muted)]">
                      未找到匹配的线路区段
                    </div>
                  ) : (
                    filteredLinesForEdit.map((f) => {
                      const active = f.properties.line_id === selectedLineId;
                      return (
                        <button
                          key={f.properties.line_id}
                          type="button"
                          onClick={() => loadLineIntoForm(f.properties.line_id)}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-[var(--accent-primary)]/18 text-[var(--text-primary)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="truncate">{f.properties.name}</span>
                          <span className="font-mono-num text-[10px] text-[var(--text-muted)] shrink-0">
                            {STATUS_META[f.properties.status].shortLabel} · {f.properties.design_speed}km/h
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    宏观建设状态
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as LineStatus)}
                    className="w-full rounded-lg px-2.5 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
                  >
                    <option value="operational" className="bg-slate-900 text-slate-100">
                      已建开通
                    </option>
                    <option value="under_construction" className="bg-slate-900 text-slate-100">
                      在建工程
                    </option>
                    <option value="planned" className="bg-slate-900 text-slate-100">
                      规划筹建
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    细分阶段
                  </label>
                  <select
                    value={editSubStage}
                    onChange={(e) => {
                      const nextStage = e.target.value as SubStage;
                      setEditSubStage(nextStage);
                      setEditStatus(SUB_STAGE_META[nextStage].macroStatus);
                    }}
                    className="w-full rounded-lg px-2.5 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
                  >
                    {SUB_STAGE_OPTIONS.map((st) => (
                      <option key={st} value={st} className="bg-slate-900 text-slate-100">
                        {SUB_STAGE_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    设计时速等级
                  </label>
                  <select
                    value={editSpeed}
                    onChange={(e) => setEditSpeed(Number(e.target.value) as SpeedTier)}
                    className="w-full rounded-lg px-2.5 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
                  >
                    {SPEED_TIERS.map((s) => (
                      <option key={s} value={s} className="bg-slate-900 text-slate-100">
                        {s} km/h
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    开工年份（可留空）
                  </label>
                  <input
                    type="text"
                    value={editStartYear}
                    onChange={(e) => setEditStartYear(e.target.value)}
                    placeholder="如 2022"
                    className="w-full rounded-lg px-2.5 py-2 text-xs font-mono-num bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    通车 / 预计通车年份（远期留空）
                  </label>
                  <input
                    type="text"
                    value={editOpenYear}
                    onChange={(e) => setEditOpenYear(e.target.value)}
                    placeholder="如 2027"
                    className="w-full rounded-lg px-2.5 py-2 text-xs font-mono-num bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  建设动态与工程备注
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => downloadJsonFile('lines-updated.geojson', lines)}
                  className="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  导出最新 lines.geojson
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-medium hover:brightness-110 transition"
                >
                  保存并实时渲染
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
