#!/usr/bin/env node
/**
 * Local Real-Time China Railway Intelligence & Map Sync Service (Zero external deps)
 * Port: 5174 (proxied by Vite at /api/*)
 *
 * Capabilities:
 * - Live crawls domestic Chinese railway news (Eastmoney Title-Scoped Search + strict railway relevance gate)
 * - Zero-Key Chinese railway domain rules engine (matches 1,385 lines, detects openings/joint-testing/construction/approvals/freight, scores confidence, extracts schedule dates)
 * - Optional OpenAI/Gemini-compatible LLM enhancement when user configures llmApiKey
 * - Generates structured News Feed, Engineering Milestone Schedule (2026-2035), and Map Update Proposals Queue
 * - Atomically applies approved proposals directly to public/data/china-rail-full.geojson
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const SERVER_DATA_DIR = path.join(__dirname, 'data');
const RAIL_GEOJSON_PATH = path.join(DATA_DIR, 'china-rail-full.geojson');
const LEGACY_INTEL_STATE_PATH = path.join(DATA_DIR, 'intel-state.json');
const INTEL_STATE_PATH = path.join(SERVER_DATA_DIR, 'intel-state.json');

const PORT = Number(process.env.INTEL_PORT || 5174);
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const STAGE_ORDER = {
  long_term_plan: 1,
  feasibility_approved: 2,
  preliminary_design: 3,
  under_construction: 4,
  joint_testing: 5,
  operational: 6,
};

const SUB_TO_MACRO = {
  long_term_plan: 'planned',
  feasibility_approved: 'planned',
  preliminary_design: 'planned',
  under_construction: 'under_construction',
  joint_testing: 'under_construction',
  operational: 'operational',
};

const DEFAULT_SETTINGS = {
  autoAcceptHighConfidence: false,
  syncIntervalMinutes: 60,
  llmBaseUrl: '',
  llmApiKey: '',
  llmModel: 'gpt-4o-mini',
};

let syncing = false;
let state = loadState();
let lineMatchers = [];

function loadRailGeoJSON() {
  if (!fs.existsSync(RAIL_GEOJSON_PATH)) {
    return { type: 'FeatureCollection', features: [] };
  }
  return JSON.parse(fs.readFileSync(RAIL_GEOJSON_PATH, 'utf8'));
}

function atomicWriteJson(filePath, data, compact = false) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, compact ? JSON.stringify(data) : JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function loadState() {
  try {
    const sourcePath = fs.existsSync(INTEL_STATE_PATH)
      ? INTEL_STATE_PATH
      : fs.existsSync(LEGACY_INTEL_STATE_PATH)
        ? LEGACY_INTEL_STATE_PATH
        : null;
    if (sourcePath) {
      const parsed = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
      return {
        last_synced_at: parsed.last_synced_at ?? null,
        total_fetched: parsed.total_fetched ?? 0,
        news: Array.isArray(parsed.news) ? parsed.news : [],
        milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
        proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      };
    }
  } catch (err) {
    console.warn('[Intel] Failed to load state:', err.message);
  }
  return {
    last_synced_at: null,
    total_fetched: 0,
    news: [],
    milestones: [],
    proposals: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function saveState() {
  atomicWriteJson(INTEL_STATE_PATH, state);
}

function buildLineMatchers(railFc) {
  const matchers = [];
  for (const feat of railFc.features || []) {
    const p = feat.properties;
    if (!p?.line_id || !p?.name) continue;
    const baseName = p.name.replace(/[（(][^）)]*[）)]/g, '').trim();
    const aliases = new Set([baseName]);
    // Extract compact stem e.g. "成渝中线高速铁路" -> "成渝中线", "雄商高速铁路" -> "雄商高铁"
    const shortStem = baseName
      .replace(/(高速铁路|高速线|高铁|客运专线|客专线|铁路|线|·.*)$/g, '')
      .trim();
    if (shortStem.length >= 2) {
      aliases.add(`${shortStem}高铁`);
      aliases.add(`${shortStem}铁路`);
      if (shortStem.length >= 3) aliases.add(shortStem);
    }
    if (p.parent_line_name && p.parent_line_name.length >= 3) {
      aliases.add(p.parent_line_name);
    }
    // Special well-known short aliases & 2026 newly opened lines
    if (p.line_id === 'huyurong-beiyanjiang') aliases.add('北沿江高铁');
    if (p.line_id === 'huyurong-yifu') aliases.add('宜涪高铁');
    if (p.line_id === 'huyurong-hewu') aliases.add('合武高铁');
    if (p.line_id === 'sichuan-tibet-yalin') aliases.add('川藏铁路');
    if (p.line_id === 'luoruo-freight') aliases.add('罗若铁路');
    if (p.name.includes('衡港')) {
      aliases.add('衡水至黄骅港高铁');
      aliases.add('衡水至黄骅港');
      aliases.add('衡港高铁');
    }
    if (p.name.includes('济滨')) {
      aliases.add('济滨高铁');
      aliases.add('津潍高铁济南联络线');
    }
    if (p.name.includes('南珠')) {
      aliases.add('南珠高铁');
      aliases.add('玉林北至岑溪东');
      aliases.add('玉岑铁路');
    }
    if (p.name.includes('广湛')) aliases.add('广湛高铁');
    if (p.name.includes('包银')) aliases.add('包银高铁');
    if (p.name.includes('淮蚌')) aliases.add('淮蚌高铁');
    if (p.name.includes('淮阜')) aliases.add('淮阜高铁');
    if (p.name.includes('巢马')) aliases.add('巢马高铁');
    if (p.name.includes('银巴')) {
      aliases.add('银巴铁路');
      aliases.add('银巴高铁');
      aliases.add('银川至巴彦浩特铁路');
      aliases.add('银川至巴彦浩特');
    }
    if (p.name.includes('包西高速')) aliases.add('西延高铁');
    if (p.name.includes('武宜段')) aliases.add('武宜高铁');
    if (p.name.includes('金建')) aliases.add('金建高铁');
    if (p.name.includes('哈伊')) aliases.add('哈伊高铁');
    if (p.name.includes('杭衢')) aliases.add('杭衢高铁');
    if (p.name.includes('宜兴高速')) aliases.add('宜兴高铁');
    if (p.name === '西渝高速线') aliases.add('西康高铁');

    matchers.push({
      line_id: p.line_id,
      name: p.name,
      status: p.status,
      sub_stage: p.sub_stage,
      design_speed: p.design_speed,
      service_type: p.service_type || 'passenger_hsr',
      open_year: p.open_year,
      aliases: [...aliases].filter((a) => a.length >= 3),
    });
  }
  return matchers;
}

const RAIL_INCLUDE_RE =
  /(高铁|高速铁路|铁路|客运专线|客专|城际铁路|重载铁路|货运铁路|中欧班列|联调联试|动车组|铁路网|火车站|铁路公司|铁路项目|铺轨|架梁|隧道贯通)/;
const NOISE_EXCLUDE_RE =
  /(涨停|跌停|主力资金|股价|收盘|龙虎榜|中纪委|违纪|白酒|光伏|基金净值|融资融券|股吧|业绩预告|研报|买入评级|大宗交易|期货主力|地产债|马来西亚|马东铁|东海岸铁路|匈塞铁路|匈牙利|雅万高铁|印尼|坦赞|蒙内|非洲|墨西哥|玛雅铁路|沙特|俄罗斯铁路|日本新干线|美国高铁|洗衣机|生产基地|晶圆|硅光|财闻联播|半导体)/;
const ANNIVERSARY_RE =
  /(周年|满月|开通运营\s*\d+\s*年|通车\s*\d+\s*年|运营\s*\d+\s*周年|累计发送旅客)/;

async function fetchEastmoneyQuery(keyword, pageSize = 12) {
  const url =
    'https://search-api-web.eastmoney.com/search/jsonp?cb=j&param=' +
    encodeURIComponent(
      JSON.stringify({
        uid: '',
        keyword,
        type: ['cmsArticleWebOld'],
        client: 'web',
        clientType: 'web',
        clientVersion: 'curr',
        param: {
          cmsArticleWebOld: {
            searchScope: 'title',
            sort: 'time',
            pageIndex: 1,
            pageSize,
            preTag: '',
            postTag: '',
          },
        },
      })
    );

  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];
  const txt = await res.text();
  const start = txt.indexOf('(');
  const end = txt.lastIndexOf(')');
  if (start < 0 || end <= start) return [];
  const json = JSON.parse(txt.slice(start + 1, end));
  return Array.isArray(json?.result?.cmsArticleWebOld) ? json.result.cmsArticleWebOld : [];
}

function classifyArticle(title, content) {
  const text = `${title} ${content}`;
  const isSpeculative = /(预计|力争|拟于|有望|计划于|建议|谋划|展望|争取|有望于)/.test(text);
  const isAnniversary = ANNIVERSARY_RE.test(title);

  let category = 'general';
  let inferredStage = null;
  let confidence = 68;

  if (
    !isAnniversary &&
    /(开通运营|正式开通|通车运营|建成通车|首趟.*发车|开通试运营|全线贯通运营)/.test(title)
  ) {
    category = 'opened';
    inferredStage = 'operational';
    confidence = isSpeculative ? 66 : 92;
  } else if (/(联调联试|试运行|动态验收|拉通试验)/.test(text)) {
    category = 'joint_testing';
    inferredStage = 'joint_testing';
    confidence = isSpeculative ? 62 : 86;
  } else if (/(正式开工|开工建设|全线铺轨|架梁|隧道贯通|合龙|封顶)/.test(text)) {
    category = 'construction';
    inferredStage = 'under_construction';
    confidence = isSpeculative ? 60 : 82;
  } else if (/(初设批复|初步设计.*批复|可研.*批复|可行性研究.*批复|纳入.*规划|铁路.*规划|铁路有限公司成立)/.test(text)) {
    category = 'approved';
    if (/初设|初步设计/.test(text)) inferredStage = 'preliminary_design';
    else if (/可研|可行性研究/.test(text)) inferredStage = 'feasibility_approved';
    else inferredStage = 'long_term_plan';
    confidence = isSpeculative ? 58 : 78;
  } else if (/(货运|重载|煤运|中欧班列|班列|陆港|铁海联运|集装箱)/.test(text)) {
    category = 'freight';
    confidence = 76;
  }

  // Extract concrete Chinese date e.g. "2026年12月26日" or "12月26日"
  let extractedDate = null;
  const currentYear = new Date().getFullYear();
  const fullDateMatch = text.match(/(202\d|203\d)年(\d{1,2})月(\d{1,2})日/);
  if (fullDateMatch) {
    extractedDate = `${fullDateMatch[1]}-${fullDateMatch[2].padStart(2, '0')}-${fullDateMatch[3].padStart(2, '0')}`;
  } else {
    const mdMatch = title.match(/(\d{1,2})月(\d{1,2})日/);
    if (mdMatch) {
      extractedDate = `${currentYear}-${mdMatch[1].padStart(2, '0')}-${mdMatch[2].padStart(2, '0')}`;
    }
  }

  return { category, inferredStage, confidence, extractedDate };
}

function matchLines(title, content) {
  const titleHits = [];
  const bodyHits = [];
  const seen = new Set();
  const body = content.slice(0, 260);

  for (const m of lineMatchers) {
    if (seen.has(m.line_id)) continue;
    if (m.aliases.some((alias) => title.includes(alias))) {
      seen.add(m.line_id);
      titleHits.push(m);
      if (titleHits.length >= 3) break;
    }
  }
  if (titleHits.length > 0) return titleHits;

  // Guard: if the title explicitly names a specific railway (e.g. "银川至巴彦浩特铁路") that wasn't matched in title,
  // do NOT falsely hijack it onto a parent/neighboring railway mentioned in the article body (e.g. "包银高铁支线工程")!
  const titleHasExplicitLine =
    /[\u4e00-\u9fa5]{2,14}(?:高速铁路|高铁|铁路|客专|城际)/.test(title) &&
    !/(全国铁路|中国铁路|长三角铁路|国铁|这条高铁|新线)/.test(title);
  if (titleHasExplicitLine) return [];

  for (const m of lineMatchers) {
    if (seen.has(m.line_id)) continue;
    if (m.aliases.some((alias) => alias.length >= 4 && body.includes(alias))) {
      seen.add(m.line_id);
      bodyHits.push(m);
      if (bodyHits.length >= 3) break;
    }
  }
  return bodyHits;
}

async function optionalLlmEnrich(newsItem) {
  const { llmBaseUrl, llmApiKey, llmModel } = state.settings;
  if (!llmApiKey || !llmBaseUrl) return null;
  try {
    const endpoint = `${llmBaseUrl.replace(/\/$/, '')}/chat/completions`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${llmApiKey}`,
      },
      body: JSON.stringify({
        model: llmModel || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: '你是中国铁路工程情报分析师。请用 1 句不超过 60 字的简体中文精炼提炼该条铁路新闻的核心工程进展、涉及区段与时间节点。',
          },
          {
            role: 'user',
            content: `标题：${newsItem.title}\n摘要：${newsItem.summary}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

function getTodayBeijingDate() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function buildScheduleMilestones(railFc, newsItems) {
  const milestones = [];
  const todayBj = getTodayBeijingDate();
  const lineSpeedMap = new Map(
    (railFc.features || []).map((f) => [
      f.properties?.line_id,
      { speed: f.properties?.design_speed || 350, svc: f.properties?.service_type || 'passenger_hsr' },
    ])
  );
  const seenNewsEvents = new Set();

  // 1. Concrete dated events from live news (deduped by date + line/stem, dynamic 已开通 vs 即将开通!)
  for (const n of newsItems) {
    if (!n.extracted_date) continue;
    if (!['opened', 'joint_testing', 'construction', 'approved'].includes(n.category)) continue;
    const primaryLineId = n.matched_line_ids[0] ?? null;
    const dedupKey = `${n.extracted_date}::${primaryLineId || n.title.slice(0, 10)}`;
    if (seenNewsEvents.has(dedupKey)) continue;
    seenNewsEvents.add(dedupKey);

    const isAlreadyOpened = n.category === 'opened' && n.extracted_date <= todayBj;
    const stageMap = {
      opened: isAlreadyOpened ? '已开通' : '即将开通',
      joint_testing: '联调联试',
      construction: '在建节点',
      approved: '前期批复',
    };
    const meta = primaryLineId ? lineSpeedMap.get(primaryLineId) : null;
    milestones.push({
      id: `ms-news-${n.id}`,
      date_label: n.extracted_date,
      sort_key: n.extracted_date,
      title: n.title,
      line_id: primaryLineId,
      line_name: n.matched_line_names[0] ?? '全国铁路新动态',
      stage_tag: n.matched_line_ids.length ? stageMap[n.category] : (isAlreadyOpened ? '已开通' : '新线快讯'),
      service_type: meta?.svc || (n.category === 'freight' ? 'freight' : 'passenger_hsr'),
      design_speed: meta?.speed || 350,
      summary: n.ai_summary || n.summary,
      source_url: n.url,
    });
  }

  // 2. Engineering milestones from all non-operational lines in china-rail-full.geojson
  for (const feat of railFc.features || []) {
    const p = feat.properties;
    if (!p || p.status === 'operational') continue;
    const openY = p.open_year;
    const dateLabel = openY ? `${openY} 年预计开通` : '中长期远期规划';
    const sortKey = openY ? `${openY}-12-31` : '2035-12-31';
    const stageTag =
      p.sub_stage === 'joint_testing'
        ? '联调联试'
        : p.status === 'under_construction'
          ? '在建节点'
          : p.sub_stage === 'long_term_plan'
            ? '远期规划'
            : '前期批复';

    milestones.push({
      id: `ms-line-${p.line_id}`,
      date_label: dateLabel,
      sort_key: sortKey,
      title: `${p.name}（${p.design_speed}km/h · ${p.length_km}km）`,
      line_id: p.line_id,
      line_name: p.name,
      stage_tag: stageTag,
      service_type: p.service_type || 'passenger_hsr',
      design_speed: p.design_speed,
      summary: p.notes || '国家重点铁路建设与规划项目。',
      source_url: p.sources?.[0]?.url,
    });
  }

  milestones.sort((a, b) => a.sort_key.localeCompare(b.sort_key));
  return milestones;
}

function applyProposalToGeoJSON(proposalId) {
  const prop = state.proposals.find((p) => p.id === proposalId);
  if (!prop) return { ok: false, error: '未找到指定变更提案' };

  let updatedFeature = null;
  if (prop.line_id && prop.proposal_type === 'stage_upgrade') {
    const railFc = loadRailGeoJSON();
    const target = railFc.features.find((f) => f.properties.line_id === prop.line_id);
    if (target) {
      target.properties.status = prop.proposed_status;
      target.properties.sub_stage = prop.proposed_sub_stage;
      if (prop.proposed_open_year) {
        target.properties.open_year = prop.proposed_open_year;
      }
      if (prop.proposed_status === 'operational' && !target.properties.operating_speed) {
        target.properties.operating_speed = target.properties.design_speed;
      }
      target.properties.notes = `${prop.proposed_note}（来源：${prop.evidence_source} ${prop.evidence_date.slice(0, 10)}）`;
      target.properties.sources = [
        { title: `${prop.evidence_source} · ${prop.evidence_title.slice(0, 28)}`, url: prop.evidence_url },
        ...(target.properties.sources || []).slice(0, 3),
      ];
      atomicWriteJson(RAIL_GEOJSON_PATH, railFc, true);
      updatedFeature = target;
      lineMatchers = buildLineMatchers(railFc);
      state.milestones = buildScheduleMilestones(railFc, state.news);
    }
  }

  prop.status = 'applied';
  saveState();
  return { ok: true, proposal: prop, updatedFeature };
}

// Auto-ingest brand-new railway geometry from OpenStreetMap Overpass when a high-confidence new_line_alert opens
async function tryAutoIngestNewLineFromOsm(prop) {
  const stem = (prop.line_name || '')
    .replace(/(高速铁路|高速线|高铁|铁路|客专|城际|线)$/g, '')
    .trim();
  if (!stem || stem.length < 2 || stem.length > 8) return null;

  const q = `[out:json][timeout:25];
(
  way["railway"="rail"]["name"~"^${stem}"](18.0,73.5,53.6,135.2);
);
out geom tags;`;

  for (const ep of ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) continue;
      const d = await res.json();
      const ways = (d.elements || []).filter(
        (e) => e.type === 'way' && Array.isArray(e.geometry) && e.geometry.length >= 2 && (!e.tags?.service || e.tags.service === 'main')
      );
      if (ways.length < 3) return null;

      // Chain adjacent segments cleanly
      const coordsList = ways.map((w) => w.geometry.map((g) => [Number(g.lon.toFixed(4)), Number(g.lat.toFixed(4))]));
      let totalKm = 0;
      const hav = (a, b) => {
        const R = 6371, dLat = ((b[1] - a[1]) * Math.PI) / 180, dLon = ((b[0] - a[0]) * Math.PI) / 180;
        const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(x));
      };
      for (const seg of coordsList) for (let i = 1; i < seg.length; i++) totalKm += hav(seg[i - 1], seg[i]);
      if (totalKm < 15) return null;

      const speedMatch = `${prop.evidence_title} ${prop.proposed_note}`.match(/(400|350|250|200|160)\s*公里/);
      const speed = speedMatch ? Number(speedMatch[1]) : 250;
      const lineId = `auto-${crypto.createHash('md5').update(stem).digest('hex').slice(0, 8)}`;
      const railFc = loadRailGeoJSON();
      if (railFc.features.some((f) => f.properties.line_id === lineId || (f.properties.name || '').startsWith(stem))) {
        return null;
      }

      const newFeat = {
        type: 'Feature',
        id: lineId,
        properties: {
          line_id: lineId,
          name: ways[0].tags?.name || prop.line_name,
          parent_line_id: lineId,
          parent_line_name: prop.line_name,
          corridors: ['高速客运网'],
          status: 'operational',
          sub_stage: 'operational',
          service_type: speed >= 200 ? 'passenger_hsr' : 'mixed',
          design_speed: speed,
          operating_speed: speed,
          length_km: Math.round(totalKm),
          bridge_tunnel_ratio: null,
          start_year: null,
          open_year: prop.proposed_open_year || new Date().getFullYear(),
          station_ids: [],
          elevation_profile: [],
          notes: `${prop.proposed_note}（由每日自动同步从 OSM 实时入图，来源：${prop.evidence_source}）`,
          sources: [{ title: `${prop.evidence_source} · ${prop.evidence_title.slice(0, 28)}`, url: prop.evidence_url }],
        },
        geometry: { type: 'MultiLineString', coordinates: coordsList },
      };

      railFc.features.push(newFeat);
      atomicWriteJson(RAIL_GEOJSON_PATH, railFc, true);
      prop.line_id = lineId;
      prop.status = 'applied';
      console.log(`[Intel Auto-Ingest] Added new OSM railway "${newFeat.properties.name}" (${Math.round(totalKm)} km, ${ways.length} ways)`);
      return newFeat;
    } catch {
      continue;
    }
  }
  return null;
}

async function runLiveSync() {
  if (syncing) return state;
  syncing = true;
  try {
    const railFc = loadRailGeoJSON();
    lineMatchers = buildLineMatchers(railFc);

    const queries = [
      '高铁开通运营',
      '铁路开通运营',
      '新线开通运营',
      '高铁联调联试',
      '铁路开工建设',
      '高速铁路可研批复',
      '货运铁路',
      '银巴铁路',
      '衡港高铁',
      '济滨高铁',
      '南珠高铁',
      '成渝中线',
      '渝昆高铁',
      '川藏铁路',
    ];

    const settled = await Promise.allSettled(queries.map((q) => fetchEastmoneyQuery(q, 10)));
    const rawItems = [];
    for (const s of settled) {
      if (s.status === 'fulfilled') rawItems.push(...s.value);
    }

    const dedup = new Map();
    for (const item of rawItems) {
      const title = (item.title || '').replace(/<[^>]+>/g, '').trim();
      const content = (item.content || '').replace(/<[^>]+>/g, '').trim();
      if (!title || !item.url) continue;
      if (!RAIL_INCLUDE_RE.test(`${title} ${content.slice(0, 120)}`)) continue;
      if (NOISE_EXCLUDE_RE.test(title)) continue;
      if (dedup.has(item.url) || dedup.has(title)) continue;
      dedup.set(item.url, { ...item, title, content });
      dedup.set(title, true);
    }

    const parsedNews = [];
    for (const [, val] of dedup) {
      if (val === true) continue;
      const cls = classifyArticle(val.title, val.content);
      const hits = matchLines(val.title, val.content);
      const id = crypto.createHash('md5').update(val.url).digest('hex').slice(0, 12);

      const newsObj = {
        id,
        title: val.title,
        summary: val.content.slice(0, 180) + (val.content.length > 180 ? '…' : ''),
        source: val.mediaName || '公开财经与交通资讯',
        url: val.url,
        published_at: val.date || new Date().toISOString().slice(0, 16).replace('T', ' '),
        category: cls.category,
        confidence: cls.confidence,
        extracted_date: cls.extractedDate,
        matched_line_ids: hits.map((h) => h.line_id),
        matched_line_names: hits.map((h) => h.name),
        ai_summary: null,
        _inferredStage: cls.inferredStage,
      };
      parsedNews.push(newsObj);
    }

    parsedNews.sort((a, b) => b.published_at.localeCompare(a.published_at));
    const topNews = parsedNews.slice(0, 45);

    // Optional LLM refinement for top 5 articles if user configured API key
    if (state.settings.llmApiKey && state.settings.llmBaseUrl) {
      for (const item of topNews.slice(0, 5)) {
        item.ai_summary = await optionalLlmEnrich(item);
      }
    }

    // Prune stale false-positive anniversary / noise / generic policy / already-operational proposals
    const operationalLineNames = new Set(
      railFc.features.filter((f) => f.properties?.status === 'operational').map((f) => f.properties.name)
    );
    state.proposals = state.proposals.filter(
      (p) =>
        !ANNIVERSARY_RE.test(p.evidence_title || '') &&
        !ANNIVERSARY_RE.test(p.line_name || '') &&
        !NOISE_EXCLUDE_RE.test(p.evidence_title || '') &&
        !(p.proposal_type === 'new_line_alert' && /^(年|个|全国|国家|全省|我省)/.test(p.line_name || '')) &&
        !(p.status === 'pending' && p.proposed_status === 'operational' && operationalLineNames.has(p.line_name))
    );

    // Generate or merge Update Proposals without duplicating existing pending/dismissed ones
    const existingProposalIds = new Set(state.proposals.map((p) => p.id));

    for (const item of topNews) {
      const inferred = item._inferredStage;
      if (!inferred) continue;

      if (item.matched_line_ids.length > 0) {
        for (const lid of item.matched_line_ids) {
          const lineMeta = lineMatchers.find((m) => m.line_id === lid);
          if (!lineMeta) continue;
          const curRank = STAGE_ORDER[lineMeta.sub_stage] || 1;
          const nextRank = STAGE_ORDER[inferred] || 1;
          if (nextRank <= curRank) continue;

          const pid = `prop-${lid}-${inferred}`;
          if (existingProposalIds.has(pid)) continue;
          existingProposalIds.add(pid);

          const openYearMatch = item.extracted_date ? Number(item.extracted_date.slice(0, 4)) : null;
          const proposal = {
            id: pid,
            created_at: new Date().toISOString(),
            status: 'pending',
            proposal_type: 'stage_upgrade',
            line_id: lid,
            line_name: lineMeta.name,
            current_status: lineMeta.status,
            current_sub_stage: lineMeta.sub_stage,
            proposed_status: SUB_TO_MACRO[inferred],
            proposed_sub_stage: inferred,
            proposed_open_year: inferred === 'operational' ? openYearMatch || 2026 : lineMeta.open_year,
            proposed_note: item.ai_summary || item.summary,
            confidence: item.confidence,
            reason: `实时新闻检测到「${lineMeta.name}」最新阶段进展（${item.title}）`,
            evidence_title: item.title,
            evidence_source: item.source,
            evidence_url: item.url,
            evidence_date: item.published_at,
          };
          state.proposals.unshift(proposal);

          if (
            state.settings.autoAcceptHighConfidence &&
            proposal.confidence >= 88 &&
            proposal.proposed_status === 'operational'
          ) {
            applyProposalToGeoJSON(proposal.id);
          }
        }
      } else if (item.category === 'opened' || item.category === 'joint_testing' || item.category === 'approved') {
        // Brand-new line opening / approval alert not yet matched to an engineering segment
        const pid = `alert-${item.id}`;
        const lineGuessMatch = item.title.match(
          /([\u4e00-\u9fa5]{2,12}(?:高铁|高速铁路|铁路|客专|城际)[\u4e00-\u9fa5]{0,10}段?)/
        );
        const lineGuess = lineGuessMatch?.[1] || '';
        const isGenericPolicy =
          !lineGuess ||
          /^(年|个|全国|国家|全省|我省|高速铁路总|铁路总|铁路网|铁路有限公司)/.test(lineGuess) ||
          /(总里程|规划|投资|护航|监控系统)/.test(lineGuess);
        if (!isGenericPolicy && !existingProposalIds.has(pid)) {
          existingProposalIds.add(pid);
          const newAlertProp = {
            id: pid,
            created_at: new Date().toISOString(),
            status: 'pending',
            proposal_type: 'new_line_alert',
            line_id: null,
            line_name: lineGuess,
            proposed_status: SUB_TO_MACRO[inferred],
            proposed_sub_stage: inferred,
            proposed_open_year: item.extracted_date ? Number(item.extracted_date.slice(0, 4)) : new Date().getFullYear(),
            proposed_note: item.ai_summary || item.summary,
            confidence: item.confidence,
            reason: '检测到全网最新新线开通/批复情报（可一键采纳或由每日同步从 OSM 自动拉取新线轨迹）',
            evidence_title: item.title,
            evidence_source: item.source,
            evidence_url: item.url,
            evidence_date: item.published_at,
          };
          state.proposals.unshift(newAlertProp);

          if (
            state.settings.autoAcceptHighConfidence &&
            newAlertProp.confidence >= 88 &&
            newAlertProp.proposed_status === 'operational'
          ) {
            await tryAutoIngestNewLineFromOsm(newAlertProp);
          }
        }
      }
    }

    // Strip internal helper field before storing
    // Reload fresh GeoJSON from disk so milestones immediately reflect any auto-applied openings!
    const latestRailFc = loadRailGeoJSON();
    lineMatchers = buildLineMatchers(latestRailFc);
    state.news = topNews.map(({ _inferredStage, ...clean }) => clean);
    state.proposals = state.proposals.slice(0, 40);
    state.milestones = buildScheduleMilestones(latestRailFc, state.news);
    state.total_fetched = state.news.length;
    state.last_synced_at = new Date().toISOString();
    saveState();
    console.log(
      `[Intel] Live sync complete: ${state.news.length} articles, ${state.milestones.length} milestones, ${state.proposals.filter((p) => p.status === 'pending').length} pending proposals.`
    );
    return state;
  } finally {
    syncing = false;
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/intel') {
      // Ensure milestones always reflect current GeoJSON even before first sync
      if (state.milestones.length === 0) {
        const railFc = loadRailGeoJSON();
        state.milestones = buildScheduleMilestones(railFc, state.news);
      }
      return sendJson(res, 200, { ...state, syncing });
    }

    if (req.method === 'POST' && url.pathname === '/api/intel/sync') {
      const next = await runLiveSync();
      return sendJson(res, 200, { ...next, syncing: false });
    }

    if (req.method === 'POST' && url.pathname === '/api/intel/apply-proposal') {
      const body = await readJsonBody(req);
      const result = applyProposalToGeoJSON(body.proposalId);
      return sendJson(res, result.ok ? 200 : 400, {
        ...result,
        intel: { ...state, syncing },
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/intel/dismiss-proposal') {
      const body = await readJsonBody(req);
      const target = state.proposals.find((p) => p.id === body.proposalId);
      if (target) {
        target.status = 'dismissed';
        saveState();
      }
      return sendJson(res, 200, { ok: true, intel: { ...state, syncing } });
    }

    if (req.method === 'POST' && url.pathname === '/api/intel/settings') {
      const body = await readJsonBody(req);
      state.settings = { ...state.settings, ...body };
      saveState();
      return sendJson(res, 200, { ok: true, settings: state.settings });
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[Intel API Error]', err);
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

const IS_ONCE_MODE = process.argv.includes('--once');
const EXPORT_SNAPSHOT = process.argv.includes('--export-snapshot');
const AUTO_APPLY_FLAG = process.argv.includes('--auto-apply');

if (IS_ONCE_MODE) {
  (async () => {
    try {
      if (AUTO_APPLY_FLAG) {
        state.settings.autoAcceptHighConfidence = true;
      }
      const next = await runLiveSync();
      if (EXPORT_SNAPSHOT) {
        const snapshot = {
          ...next,
          settings: {
            ...next.settings,
            llmApiKey: '',
          },
        };
        const snapPath = path.join(DATA_DIR, 'intel-snapshot.json');
        atomicWriteJson(snapPath, snapshot);
        console.log(
          `[Intel CI] Exported redacted snapshot to ${snapPath} (${snapshot.news.length} news, ${snapshot.milestones.length} milestones)`
        );
      }
      process.exit(0);
    } catch (err) {
      console.error('[Intel CI] Sync failed:', err);
      process.exit(1);
    }
  })();
} else {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[Intel] China Railway Intelligence Sync Service listening on http://127.0.0.1:${PORT}`);
    // Run initial live sync if cache is missing or > 30 minutes old
    const stale =
      !state.last_synced_at ||
      Date.now() - new Date(state.last_synced_at).getTime() > 30 * 60 * 1000;
    if (stale) {
      void runLiveSync();
    }
    // Background periodic auto-sync
    setInterval(() => {
      void runLiveSync();
    }, Math.max(15, state.settings.syncIntervalMinutes || 60) * 60 * 1000);
  });
}
