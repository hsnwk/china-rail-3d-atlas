// EdgeOne Pages Edge Function: GET/POST /api/intel
// Web-standard V8 Edge Runtime (zero Node.js dependencies)
// Merges real-time domestic railway news with the daily GitHub Actions full-network snapshot.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const QUERIES = [
  '高铁开通运营',
  '铁路开通运营',
  '高铁联调联试',
  '铁路开工建设',
  '高速铁路可研批复',
  '银巴铁路',
];

const DOMESTIC_RE = /(高铁|高速铁路|客专|铁路|城际铁路|动车组|国铁集团|中铁|火车站)/;
const FOREIGN_NOISE_RE =
  /(印尼|雅万|匈塞|匈牙利|中老|中吉乌|泰国|越南|马东铁|马来西亚|东海岸铁路|墨西哥|玛雅铁路|非洲|坦赞|蒙内|欧洲|沙特|俄罗斯铁路|日本新干线|美国高铁|印度高铁|洗衣机|生产基地|晶圆|硅光|财闻联播|半导体|涨停|跌停|主力资金)/;
const ANNIVERSARY_RE =
  /(周年|满月|开通运营\s*\d+\s*年|通车\s*\d+\s*年|运营\s*\d+\s*周年|累计发送旅客)/;

const LINE_KEYWORDS = [
  { id: 'cn-uc-ftxcce', name: '济滨高速线', re: /济滨高铁|济滨高速|津潍高铁济南联络线/ },
  { id: 'cn-s8-1kzx7in', name: '南珠高速线', re: /南珠高铁|南珠高速|玉林北至岑溪东|玉岑铁路/ },
  { id: 'cn-4i-1ekh6ei', name: '衡港高速线', re: /衡港高铁|衡水至黄骅港|衡港高速/ },
  { id: 'cn-3j-l98rwa', name: '淮蚌高速线', re: /淮蚌高铁|淮蚌高速/ },
  { id: 'cn-1d-n7wnmy', name: '淮阜高速线', re: /淮阜高铁|淮阜高速/ },
  { id: 'cn-pj-w1utla', name: '巢马高速线', re: /巢马高铁|巢马城际/ },
  { id: 'xiongshang-hsr', name: '雄商高速铁路（雄安—商丘）', re: /雄商高铁|雄商高速|雄安新区至商丘/ },
  { id: 'xishi-hsr', name: '西十高速铁路（西安—十堰）', re: /西十高铁|西十高速|西安至十堰/ },
  { id: 'cn-gz-sw3bq4', name: '广湛高速线', re: /广湛高铁|广湛高速|广州至湛江/ },
  { id: 'cn-ou-1nx2drb', name: '包银高速线', re: /包银高铁|包银高速|包头至银川/ },
  { id: 'chengyu-middle', name: '成渝中线高速铁路（400 预留试验段）', re: /成渝中线/ },
  { id: 'yukun-yungui', name: '渝昆高铁·云贵段（宜宾—昆明南）', re: /渝昆高铁|渝昆高速/ },
  { id: 'huyurong-beiyanjiang', name: '沪渝蓉沿江高铁·北沿江段（上海—南京—合肥）', re: /北沿江高铁|沪渝蓉.*北沿江|沪渝蓉.*沪宁|崇太长江隧道/ },
  { id: 'huyurong-hewu', name: '沪渝蓉沿江高铁·合武段（合肥—武汉）', re: /合武高铁|沪渝蓉.*合武/ },
  { id: 'huyurong-yifu', name: '沪渝蓉沿江高铁·宜涪段（宜昌—恩施—涪陵—重庆东）', re: /宜涪高铁|沪渝蓉.*宜涪/ },
  { id: 'chengdawan-hsr', name: '成达万高速铁路（成都—达州南—万州北）', re: /成达万/ },
  { id: 'xiyu-hsr', name: '西渝高速铁路·正线（西安东—安康西—达州南—重庆西）', re: /西渝高铁|西康高铁|康渝高铁/ },
  { id: 'xiyu-wanzhou-branch', name: '西渝高速铁路·万州支线（樊哙—开州—万州北）', re: /西渝.*万州|樊哙.*万州|开州站/ },
  { id: 'jinwei-weisu-hsr', name: '京沪二通道·津潍及潍宿高铁', re: /津潍高铁|潍宿高铁|京沪二通道/ },
  { id: 'tongsujiayong-hsr', name: '通苏嘉甬高速铁路（南通—苏州—嘉兴—宁波）', re: /通苏嘉甬/ },
  { id: 'yanyu-hsr', name: '延榆高速铁路（延安—榆林）', re: /延榆高铁|延榆鄂/ },
  { id: 'sichuan-tibet-yalin', name: '川藏铁路·雅林段（雅安—林芝）', re: /川藏铁路/ },
  { id: 'huangbai-mixed', name: '黄百铁路（黄桶—百色·西部陆海新通道西线）', re: /黄百铁路/ },
  { id: 'luoruo-freight', name: '罗布泊至若羌铁路（新疆环塔货运干线）', re: /罗若铁路|罗布泊至若羌/ },
  { id: 'ruimei-mixed', name: '瑞梅铁路（瑞金—梅州）', re: /瑞梅铁路/ },
  { id: 'jinghu-hsr', name: '京沪高速铁路', re: /京沪高铁|京沪高速/ },
];

const FALLBACK_MILESTONES = [
  {
    id: 'ms-henggang',
    date_label: '2026-12-28',
    sort_key: '2026-12-28',
    title: '衡水至黄骅港高速铁路（衡港高铁）正式开通运营',
    line_id: 'cn-4i-1ekh6ei',
    line_name: '衡港高速线',
    stage_tag: '即将开通',
    service_type: 'passenger_hsr',
    design_speed: 250,
    summary: '正线全长224公里，设计时速250km/h，全线设11座车站，武邑、阜城、泊头、黄骅迈入高铁时代。',
  },
  {
    id: 'ms-chengyu-mid',
    date_label: '2027 年预计开通',
    sort_key: '2027-12-31',
    title: '成渝中线高速铁路（400 预留试验段 · 292km）',
    line_id: 'chengyu-middle',
    line_name: '成渝中线高速铁路（400 预留试验段）',
    stage_tag: '在建节点',
    service_type: 'passenger_hsr',
    design_speed: 400,
    summary: 'CR450 400km/h 高标试验段全线推进，建成后成都至重庆最快约50分钟通达。',
  },
  {
    id: 'ms-yukun',
    date_label: '2027 年预计开通',
    sort_key: '2027-12-31',
    title: '渝昆高铁·云贵段（宜宾—昆明南）',
    line_id: 'yukun-yungui',
    line_name: '渝昆高铁·云贵段（宜宾—昆明南）',
    stage_tag: '在建节点',
    service_type: 'passenger_hsr',
    design_speed: 350,
    summary: '宜宾至昆明南全线通车目标，贯通京昆通道西南段。',
  },
  {
    id: 'ms-chengdawan',
    date_label: '2027 年预计开通',
    sort_key: '2027-12-31',
    title: '成达万高速铁路（成都—达州南—万州北）',
    line_id: 'chengdawan-hsr',
    line_name: '成达万高速铁路（成都—达州南—万州北）',
    stage_tag: '在建节点',
    service_type: 'passenger_hsr',
    design_speed: 350,
    summary: '沿江通道北翼350km/h客专干线，串联川东北与三峡枢纽。',
  },
  {
    id: 'ms-xiyu',
    date_label: '2028 年预计开通',
    sort_key: '2028-12-31',
    title: '西渝高速铁路·正线及万州支线',
    line_id: 'xiyu-hsr',
    line_name: '西渝高速铁路·正线（西安东—安康西—达州南—重庆西）',
    stage_tag: '在建节点',
    service_type: 'passenger_hsr',
    design_speed: 350,
    summary: '穿越秦岭与大巴山脉，正线及樊哙—开州—万州北支线同步建设。',
  },
  {
    id: 'ms-beiyanjiang',
    date_label: '2028 年预计开通',
    sort_key: '2028-12-31',
    title: '沪渝蓉沿江高铁·北沿江段（上海—南京—合肥）',
    line_id: 'huyurong-beiyanjiang',
    line_name: '沪渝蓉沿江高铁·北沿江段（上海—南京—合肥）',
    stage_tag: '在建节点',
    service_type: 'passenger_hsr',
    design_speed: 350,
    summary: '含崇太长江隧道等控制性工程，构建长三角北翼350km/h沿江通道。',
  },
  {
    id: 'ms-yalin',
    date_label: '2032 年预计开通',
    sort_key: '2032-12-31',
    title: '川藏铁路·雅林段（雅安—林芝）',
    line_id: 'sichuan-tibet-yalin',
    line_name: '川藏铁路·雅林段（雅安—林芝）',
    stage_tag: '在建节点',
    service_type: 'mixed',
    design_speed: 200,
    summary: '穿越横断山脉高桥隧世纪工程。',
  },
];

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function stripHtml(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDate(title, summary) {
  const text = `${title} ${summary}`;
  const full = text.match(/(202\d|203\d)年(\d{1,2})月(\d{1,2})日/);
  if (full) {
    return `${full[1]}-${full[2].padStart(2, '0')}-${full[3].padStart(2, '0')}`;
  }
  const md = title.match(/(\d{1,2})月(\d{1,2})日/);
  if (md) {
    const y = new Date().getFullYear();
    return `${y}-${md[1].padStart(2, '0')}-${md[2].padStart(2, '0')}`;
  }
  return null;
}

function classifyNews(title, content) {
  const txt = `${title} ${content}`;
  if (ANNIVERSARY_RE.test(title)) return 'general';
  if (/(开通运营|正式通车|正式开通|首发列车|建成通车|通车运营)/.test(title)) return 'opened';
  if (/(联调联试|试运行|动态验收|拉通试验)/.test(txt)) return 'joint_testing';
  if (/(可研批复|初步设计批复|初设批复|环评批复|获批|核准)/.test(txt)) return 'approved';
  if (/(货运|重载|煤运|中欧班列|班列|疏港|集装箱)/.test(txt)) return 'freight';
  if (/(正式开工|开工建设|贯通|合龙|铺轨|架梁|封顶)/.test(txt)) return 'construction';
  return 'general';
}

async function fetchEastmoney(keyword) {
  const param = JSON.stringify({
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
        pageSize: 8,
        preTag: '',
        postTag: '',
      },
    },
  });
  const url = `https://search-api-web.eastmoney.com/search/jsonp?cb=jQuery_cb&param=${encodeURIComponent(param)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7500);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Referer: 'https://so.eastmoney.com/' },
      signal: ctrl.signal,
    });
    if (!res.ok) return [];
    const text = await res.text();
    const m = text.match(/jQuery_cb\(([\s\S]*)\)\s*;?\s*$/);
    if (!m) return [];
    const json = JSON.parse(m[1]);
    return json?.result?.cmsArticleWebOld || [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchStaticSnapshot(requestUrl) {
  if (!requestUrl) return null;
  try {
    const snapRes = await fetch(new URL('/data/intel-snapshot.json', requestUrl).toString(), {
      headers: { Accept: 'application/json' },
    });
    if (!snapRes.ok) return null;
    const ct = snapRes.headers.get('content-type') || '';
    if (!ct.includes('json')) return null;
    return await snapRes.json();
  } catch {
    return null;
  }
}

export async function buildEdgeIntelPayload(requestUrl) {
  const [snapshot, ...results] = await Promise.all([
    fetchStaticSnapshot(requestUrl),
    ...QUERIES.map((q) => fetchEastmoney(q)),
  ]);

  const seenTitles = new Set();
  const liveNews = [];

  for (const list of results) {
    for (const item of list) {
      const title = stripHtml(item.title);
      if (!title || seenTitles.has(title)) continue;
      const summary = stripHtml(item.content).slice(0, 180) || title;
      if (!DOMESTIC_RE.test(`${title} ${summary.slice(0, 80)}`)) continue;
      if (FOREIGN_NOISE_RE.test(title)) continue;
      seenTitles.add(title);

      const category = classifyNews(title, summary);
      const matched = LINE_KEYWORDS.filter((lk) => lk.re.test(`${title} ${summary}`));
      const extractedDate = extractDate(title, summary);

      liveNews.push({
        id: `edge-${item.code || simpleHash(title)}`,
        title,
        summary,
        source: stripHtml(item.mediaName) || '公开财经与交通资讯',
        url: item.url || 'https://so.eastmoney.com/',
        published_at: item.date || new Date().toISOString().slice(0, 16).replace('T', ' '),
        category,
        extracted_date: extractedDate,
        matched_line_ids: matched.map((m) => m.id),
        matched_line_names: matched.map((m) => m.name),
        confidence: category === 'opened' ? 90 : category === 'joint_testing' ? 84 : 74,
      });
    }
  }

  // Merge snapshot news (preserving full 1,187-line matches from GitHub Actions) without duplicates
  const mergedNews = [...liveNews];
  if (Array.isArray(snapshot?.news)) {
    for (const sn of snapshot.news) {
      if (!sn?.title || FOREIGN_NOISE_RE.test(sn.title)) continue;
      if (seenTitles.has(sn.title)) {
        // Enrich live item with snapshot's broader line match if live had none
        const existing = mergedNews.find((x) => x.title === sn.title);
        if (existing && existing.matched_line_ids.length === 0 && sn.matched_line_ids?.length > 0) {
          existing.matched_line_ids = sn.matched_line_ids;
          existing.matched_line_names = sn.matched_line_names;
        }
        continue;
      }
      seenTitles.add(sn.title);
      mergedNews.push({
        ...sn,
        category: ANNIVERSARY_RE.test(sn.title) ? 'general' : sn.category,
      });
    }
  }

  mergedNews.sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));

  // Build valid milestones matching EngineeringMilestone schema
  const baseMilestones =
    Array.isArray(snapshot?.milestones) && snapshot.milestones.length > 0
      ? snapshot.milestones.filter((m) => m && m.date_label && m.service_type)
      : FALLBACK_MILESTONES;

  const existingMsTitles = new Set(baseMilestones.map((m) => m.title));
  const liveMilestones = [];
  const stageMap = {
    opened: '即将开通',
    joint_testing: '联调联试',
    construction: '在建节点',
    approved: '前期批复',
  };
  for (const n of liveNews) {
    if (!n.extracted_date || existingMsTitles.has(n.title)) continue;
    if (!['opened', 'joint_testing', 'construction', 'approved'].includes(n.category)) continue;
    existingMsTitles.add(n.title);
    liveMilestones.push({
      id: `ms-live-${n.id}`,
      date_label: n.extracted_date,
      sort_key: n.extracted_date,
      title: n.title,
      line_id: n.matched_line_ids[0] ?? null,
      line_name: n.matched_line_names[0] ?? '全国铁路新动态',
      stage_tag: stageMap[n.category] || '新线快讯',
      service_type: 'passenger_hsr',
      design_speed: 350,
      summary: n.summary,
      source_url: n.url,
    });
  }

  const milestones = [...liveMilestones, ...baseMilestones].sort((a, b) =>
    String(a.sort_key || a.date_label).localeCompare(String(b.sort_key || b.date_label))
  );

  // Preserve valid proposals from snapshot (excluding anniversary false positives)
  const proposals = Array.isArray(snapshot?.proposals)
    ? snapshot.proposals.filter(
        (p) =>
          p &&
          !ANNIVERSARY_RE.test(p.evidence_title || '') &&
          !ANNIVERSARY_RE.test(p.line_name || '')
      )
    : [];

  return {
    last_synced_at: new Date().toISOString(),
    syncing: false,
    total_fetched: mergedNews.length,
    news: mergedNews.slice(0, 35),
    milestones,
    proposals,
    settings: {
      autoAcceptHighConfidence: false,
      syncIntervalMinutes: 60,
      llmBaseUrl: '',
      llmApiKey: '',
      llmModel: 'gpt-4o-mini',
    },
  };
}

export function jsonResponse(data, status = 200, cacheHeader = 'no-store') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'Content-Type',
      'cache-control': cacheHeader,
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'Content-Type',
    },
  });
}

export async function onRequestGet(context) {
  try {
    const payload = await buildEdgeIntelPayload(context.request?.url);
    return jsonResponse(payload, 200, 'public, max-age=180, s-maxage=600');
  } catch (err) {
    return jsonResponse({ error: String(err?.message || err) }, 500);
  }
}

export async function onRequestPost(context) {
  try {
    const payload = await buildEdgeIntelPayload(context.request?.url);
    return jsonResponse(payload, 200, 'no-store');
  } catch (err) {
    return jsonResponse({ error: String(err?.message || err) }, 500);
  }
}
