import { useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  Newspaper,
  CalendarClock,
  GitPullRequestDraft,
  ExternalLink,
  LocateFixed,
  Check,
  Ban,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { getSpeedColor, SERVICE_TYPE_META, STATUS_META, SUB_STAGE_META } from '../config/theme';
import type { ThemeMode } from '../types/hsr';
import type {
  IntelPayload,
  IntelSettings,
  NewsCategory,
} from '../types/intel';

interface IntelCenterDrawerProps {
  intel: IntelPayload | null;
  loading: boolean;
  syncing: boolean;
  errorMsg: string | null;
  theme: ThemeMode;
  onSyncNow: () => void;
  onApplyProposal: (proposalId: string) => void;
  onDismissProposal: (proposalId: string) => void;
  onSaveIntelSettings: (patch: Partial<IntelSettings>) => void;
  onFocusLineById: (lineId: string) => void;
  onClose: () => void;
}

const CATEGORY_META: Record<NewsCategory | 'all', { label: string; colorClass: string }> = {
  all: { label: '全部', colorClass: 'bg-[var(--surface-elevated)] text-[var(--text-primary)]' },
  opened: { label: '开通运营', colorClass: 'bg-emerald-500/18 text-emerald-400 border-emerald-500/30' },
  joint_testing: { label: '联调联试', colorClass: 'bg-amber-500/18 text-amber-400 border-amber-500/30' },
  construction: { label: '开工与节点', colorClass: 'bg-sky-500/18 text-sky-400 border-sky-500/30' },
  approved: { label: '规划批复', colorClass: 'bg-violet-500/18 text-violet-400 border-violet-500/30' },
  freight: { label: '货运重载', colorClass: 'bg-orange-500/18 text-orange-400 border-orange-500/30' },
  general: { label: '路网动态', colorClass: 'bg-slate-500/18 text-slate-300 border-slate-500/30' },
};

const FILTER_CATEGORIES: (NewsCategory | 'all')[] = [
  'all',
  'opened',
  'joint_testing',
  'construction',
  'approved',
  'freight',
];

export function IntelCenterDrawer({
  intel,
  loading,
  syncing,
  errorMsg,
  theme,
  onSyncNow,
  onApplyProposal,
  onDismissProposal,
  onSaveIntelSettings,
  onFocusLineById,
  onClose,
}: IntelCenterDrawerProps) {
  const [tab, setTab] = useState<'news' | 'schedule' | 'proposals'>('news');
  const [catFilter, setCatFilter] = useState<NewsCategory | 'all'>('all');
  const [showConfig, setShowConfig] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [llmBaseUrl, setLlmBaseUrl] = useState(intel?.settings.llmBaseUrl ?? '');
  const [llmApiKey, setLlmApiKey] = useState(intel?.settings.llmApiKey ?? '');
  const [llmModel, setLlmModel] = useState(intel?.settings.llmModel ?? 'gpt-4o-mini');

  const news = intel?.news ?? [];
  const milestones = intel?.milestones ?? [];
  const proposals = intel?.proposals ?? [];

  const pendingProposals = useMemo(
    () => proposals.filter((p) => p.status === 'pending'),
    [proposals]
  );
  const handledProposals = useMemo(
    () => proposals.filter((p) => p.status !== 'pending'),
    [proposals]
  );

  const filteredNews = useMemo(() => {
    if (catFilter === 'all') return news;
    return news.filter((n) => n.category === catFilter);
  }, [news, catFilter]);

  const lastSyncText = intel?.last_synced_at
    ? new Date(intel.last_synced_at).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '尚未检索';

  return (
    <aside className="glass-panel-strong rounded-2xl w-[420px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-132px)] flex flex-col overflow-hidden animate-[slideDown_160ms_ease-out] max-md:fixed max-md:inset-x-2.5 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:w-auto max-md:max-h-[68dvh] max-md:z-40">
      <div className="md:hidden w-9 h-1 rounded-full bg-[var(--text-muted)]/35 mx-auto mt-2 shrink-0" />
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
              铁路动态、工程日程与实时入图
            </h2>
          </div>
          <div className="mt-0.5 text-[10px] font-mono-num text-[var(--text-muted)]">
            最近联网检索：{lastSyncText} · 收录 {news.length} 篇稿件 · {milestones.length} 项日程
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncNow}
            title="立即联网检索最新中国铁路开通、联调与开工报道"
            className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-[11px] font-medium flex items-center gap-1.5 hover:brightness-110 disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? '检索中' : '立即检索'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLlmBaseUrl(intel?.settings.llmBaseUrl ?? '');
              setLlmApiKey(intel?.settings.llmApiKey ?? '');
              setLlmModel(intel?.settings.llmModel ?? 'gpt-4o-mini');
              setShowConfig((v) => !v);
            }}
            title="自动入库与可选 LLM 摘要设置"
            aria-label="自动入库与可选 LLM 摘要设置"
            className={`p-1.5 rounded-lg transition-colors ${
              showConfig
                ? 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭情报中心"
            className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional Auto-Sync & LLM Settings Panel */}
      {showConfig && intel && (
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-2.5 text-xs">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] text-[var(--text-secondary)]">
              高置信度（≥88%）正式开通稿自动入库更新地图
            </span>
            <input
              type="checkbox"
              checked={intel.settings.autoAcceptHighConfidence}
              onChange={(e) =>
                onSaveIntelSettings({ autoAcceptHighConfidence: e.target.checked })
              }
              className="accent-[var(--accent-primary)]"
            />
          </label>

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              可选 LLM 智能摘要增强（OpenAI 兼容接口，留空使用零 Key 规则引擎）
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={llmBaseUrl}
                onChange={(e) => setLlmBaseUrl(e.target.value)}
                placeholder="Base URL (如 https://api.openai.com/v1)"
                className="rounded-lg px-2.5 py-1.5 text-[11px] bg-[var(--surface-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
              />
              <input
                type="text"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                placeholder="模型名 (如 gpt-4o-mini)"
                className="rounded-lg px-2.5 py-1.5 text-[11px] bg-[var(--surface-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                value={llmApiKey}
                onChange={(e) => setLlmApiKey(e.target.value)}
                placeholder="API Key（仅存本地服务配置，不上传第三方）"
                className="flex-1 rounded-lg px-2.5 py-1.5 text-[11px] bg-[var(--surface-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveIntelSettings({ llmBaseUrl, llmApiKey, llmModel });
                  setShowConfig(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-[11px] font-medium"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3 Navigation Tabs */}
      <div className="px-3 pt-2 border-b border-[var(--border-subtle)] flex items-center gap-1">
        <button
          type="button"
          onClick={() => setTab('news')}
          className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
            tab === 'news'
              ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>动态稿件</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('schedule')}
          className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
            tab === 'schedule'
              ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>工程日程</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('proposals')}
          className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
            tab === 'proposals'
              ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <GitPullRequestDraft className="w-3.5 h-3.5" />
          <span>待审变更</span>
          {pendingProposals.length > 0 && (
            <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded-full bg-[var(--accent-primary)] text-white">
              {pendingProposals.length}
            </span>
          )}
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto editorial-scroll space-y-3 flex-1">
        {errorMsg && (
          <div className="rounded-xl p-3 text-xs bg-rose-500/12 border border-rose-500/30 text-rose-300">
            {errorMsg}
          </div>
        )}

        {loading && !intel && (
          <div className="py-12 text-center text-xs text-[var(--text-muted)]">
            正在连接本地实时铁路情报服务...
          </div>
        )}

        {/* TAB 1: NEWS FEED */}
        {tab === 'news' && (
          <>
            <div className="flex flex-wrap gap-1">
              {FILTER_CATEGORIES.map((c) => {
                const active = catFilter === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`px-2 py-1 rounded-md text-[10px] border transition-all ${
                      active
                        ? 'bg-[var(--accent-primary)] text-white border-transparent font-medium'
                        : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {CATEGORY_META[c].label}
                  </button>
                );
              })}
            </div>

            {filteredNews.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                当前分类暂无稿件，点击右上角「立即检索」抓取最新铁路新闻。
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredNews.map((item) => {
                  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.general;
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded border font-medium ${meta.colorClass}`}>
                            {meta.label}
                          </span>
                          <span className="text-[var(--text-secondary)]">{item.source}</span>
                        </div>
                        <span className="font-mono-num text-[var(--text-muted)]">
                          {item.published_at.slice(0, 16)}
                        </span>
                      </div>

                      <h3 className="text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
                        {item.title}
                      </h3>

                      <div className="space-y-1">
                        <p
                          className={`text-[11px] leading-relaxed text-[var(--text-secondary)] ${
                            expandedIds[item.id] ? '' : 'line-clamp-3'
                          }`}
                        >
                          {item.ai_summary || item.summary}
                        </p>
                        {(item.ai_summary || item.summary).length > 86 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className="text-[10px] text-[var(--accent-primary)] hover:underline"
                          >
                            {expandedIds[item.id] ? '收起摘要' : '展开全文'}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between flex-wrap gap-1.5 pt-1">
                        <div className="flex flex-wrap gap-1">
                          {item.matched_line_ids.map((lid, i) => (
                            <button
                              key={lid}
                              type="button"
                              onClick={() => onFocusLineById(lid)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 transition"
                            >
                              <LocateFixed className="w-2.5 h-2.5" />
                              {item.matched_line_names[i] || lid}
                            </button>
                          ))}
                          {item.extracted_date && (
                            <span className="font-mono-num px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-400 text-[10px]">
                              节点 {item.extracted_date}
                            </span>
                          )}
                        </div>

                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <span>原文</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: ENGINEERING SCHEDULE */}
        {tab === 'schedule' && (
          <div className="relative pl-4 space-y-2.5">
            <div className="absolute left-[7px] top-2 bottom-2 w-px bg-[var(--border-strong)]" />
            {milestones.map((ms) => {
              const col = getSpeedColor(ms.design_speed, theme);
              return (
                <div
                  key={ms.id}
                  className="relative rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors space-y-1.5"
                >
                  <span
                    className="absolute -left-[13px] top-4 w-2.5 h-2.5 rounded-full border-2 border-[var(--surface-canvas)]"
                    style={{ backgroundColor: col }}
                  />
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {ms.date_label}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--surface-canvas)] text-[var(--text-secondary)]">
                        {(SERVICE_TYPE_META[ms.service_type] ?? SERVICE_TYPE_META.passenger_hsr).shortLabel}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded font-medium"
                        style={{ backgroundColor: `${col}22`, color: col }}
                      >
                        {ms.stage_tag}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                    {ms.title}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {ms.summary}
                  </p>

                  <div className="flex items-center justify-between pt-0.5">
                    {ms.line_id ? (
                      <button
                        type="button"
                        onClick={() => onFocusLineById(ms.line_id!)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        <LocateFixed className="w-3 h-3" />
                        在 3D 地图中定位该工程
                      </button>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)]">全网实时日程快讯</span>
                    )}
                    {ms.source_url && (
                      <a
                        href={ms.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        出处 <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: UPDATE PROPOSALS QUEUE */}
        {tab === 'proposals' && (
          <div className="space-y-3">
            <div className="rounded-xl p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
              规则引擎会对比实时新闻与当前路网状态，自动生成升级提案或新线提醒。点击
              <strong className="text-[var(--text-primary)]">「一键采纳入图」</strong>
              将原子写回本地全量 GeoJSON 并即时刷新 3D 地图。
            </div>

            {pendingProposals.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                暂无待审核的变更提案，所有高置信度路网状态均为最新。
              </div>
            ) : (
              pendingProposals.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-amber-500/35 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/18 text-amber-400 font-medium">
                      {p.proposal_type === 'stage_upgrade' ? '线路阶段升级' : '新线开通/批复情报'}
                    </span>
                    <span
                      className={`font-mono-num px-1.5 py-0.5 rounded ${
                        p.confidence >= 85
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-slate-500/20 text-[var(--text-secondary)]'
                      }`}
                    >
                      置信度 {p.confidence}%
                    </span>
                  </div>

                  <div className="text-xs font-bold text-[var(--text-primary)]">{p.line_name}</div>

                  <div className="flex items-center gap-1.5 text-[11px] font-mono-num">
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface-canvas)] text-[var(--text-muted)]">
                      {p.current_sub_stage ? SUB_STAGE_META[p.current_sub_stage].label : '未收录'}
                    </span>
                    <span className="text-[var(--text-muted)]">→</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/18 text-emerald-400 font-semibold">
                      {STATUS_META[p.proposed_status].shortLabel} · {SUB_STAGE_META[p.proposed_sub_stage].label}
                    </span>
                    {p.proposed_open_year && (
                      <span className="text-[10px] text-[var(--text-muted)]">
                        ({p.proposed_open_year}年)
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    依据：<a href={p.evidence_url} target="_blank" rel="noreferrer" className="underline hover:text-[var(--text-primary)]">{p.evidence_title}</a>
                    <span className="text-[var(--text-muted)]">（{p.evidence_source}）</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {p.line_id ? (
                      <button
                        type="button"
                        onClick={() => onFocusLineById(p.line_id!)}
                        className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        <LocateFixed className="w-3 h-3" />
                        预览定位
                      </button>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)]">可结合 OSM 脚本补充轨迹</span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDismissProposal(p.id)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] inline-flex items-center gap-1"
                      >
                        <Ban className="w-3 h-3" />
                        忽略
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyProposal(p.id)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium hover:brightness-110 inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        一键采纳入图
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}

            {handledProposals.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="text-[10px] text-[var(--text-muted)]">已处理记录</div>
                {handledProposals.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-[var(--surface-elevated)]/60 text-[var(--text-muted)]"
                  >
                    <span className="truncate">{p.line_name}</span>
                    <span className={p.status === 'applied' ? 'text-emerald-400' : ''}>
                      {p.status === 'applied' ? '已采纳入图 ✓' : '已忽略'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
