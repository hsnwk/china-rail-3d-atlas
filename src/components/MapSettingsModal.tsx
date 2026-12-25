import { useState } from 'react';
import { X, Settings2, Globe, Mountain, ShieldCheck } from 'lucide-react';
import { DEFAULT_DEM_URL } from '../config/theme';
import type { MapSettings } from '../types/hsr';

interface MapSettingsModalProps {
  settings: MapSettings;
  onSave: (next: MapSettings) => void;
  onClose: () => void;
}

export function MapSettingsModal({ settings, onSave, onClose }: MapSettingsModalProps) {
  const [draft, setDraft] = useState<MapSettings>({ ...settings });

  const handleApply = () => {
    onSave({
      ...draft,
      customDemUrl: draft.customDemUrl.trim() || DEFAULT_DEM_URL,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="glass-panel-strong rounded-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              3D 地形源与合规底图配置
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Compliance & CRS Info */}
          <div className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              当前默认采用<strong className="text-[var(--text-primary)]">精绘浮雕底图</strong>
              （本地内置标准中国国界、34 省级行政区及南海十段线 GeoJSON + Terrarium DEM 山体阴影），全链路统一{' '}
              <code>WGS-84 / CGCS2000</code> 坐标系，无境外底图边界错绘风险。
            </div>
          </div>

          {/* Tianditu Configuration */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              天地图官方 WGS-84 底图叠加（可选）
            </div>
            <input
              type="text"
              value={draft.tiandituKey}
              onChange={(e) => setDraft({ ...draft, tiandituKey: e.target.value })}
              placeholder="输入天地图浏览器端 Token (tk)，留空则仅显示精绘浮雕底图"
              className="w-full rounded-lg px-3 py-2 font-mono-num text-xs bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] outline-none"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'none', label: '关闭（精绘浮雕）' },
                  { id: 'vec', label: '天地图矢量 + 注记' },
                  { id: 'img', label: '天地图影像 + 注记' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, tiandituLayer: opt.id })}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
                    draft.tiandituLayer === opt.id
                      ? 'bg-[var(--accent-primary)]/20 border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[var(--text-muted)]">
              注：若需接入高德/腾讯底图，请注意其采用 GCJ-02 加密坐标系，需在瓦片代理层做坐标纠偏以匹配 WGS-84 地形与高铁路网。
            </p>
          </div>

          {/* DEM Exaggeration & Source */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Mountain className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                3D 山脉地形夸大系数
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">
                {draft.terrainExaggeration.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={4.0}
              step={0.1}
              value={draft.terrainExaggeration}
              onChange={(e) =>
                setDraft({ ...draft, terrainExaggeration: Number(e.target.value) })
              }
              className="w-full h-1.5 accent-[var(--accent-primary)] cursor-pointer"
            />
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                DEM 瓦片源模板（Terrarium RGB 编码）
              </label>
              <input
                type="text"
                value={draft.customDemUrl}
                onChange={(e) => setDraft({ ...draft, customDemUrl: e.target.value })}
                className="w-full rounded-lg px-3 py-1.5 font-mono-num text-[11px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] outline-none"
              />
            </div>
          </div>

          {/* Switches */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[var(--text-secondary)]">显示省级极简地理名称标注</span>
              <input
                type="checkbox"
                checked={draft.showProvinceLabels}
                onChange={(e) =>
                  setDraft({ ...draft, showProvinceLabels: e.target.checked })
                }
                className="accent-[var(--accent-primary)]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[var(--text-secondary)]">开启 Deck.gl 在建线路柔和流光特效</span>
              <input
                type="checkbox"
                checked={draft.enableDeckPulse}
                onChange={(e) =>
                  setDraft({ ...draft, enableDeckPulse: e.target.checked })
                }
                className="accent-[var(--accent-primary)]"
              />
            </label>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-medium hover:brightness-110 transition"
          >
            应用配置
          </button>
        </div>
      </div>
    </div>
  );
}
