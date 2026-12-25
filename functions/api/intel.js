// EdgeOne Pages Edge Function: GET/POST /api/intel
// Web-standard V8 Edge Runtime (zero Node.js dependencies)

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const QUERIES = ['高铁开通运营', '高铁联调联试', '铁路开工建设', '高速铁路可研批复'];

const DOMESTIC_RE = /(高铁|高速铁路|客专|铁路|城际铁路|动车|国铁集团|中铁)/;
const FOREIGN_NOISE_RE =
  /(印尼|雅万|匈塞|中老|中吉乌|泰国|越南|马东铁|非洲|欧洲|日本新干线|美国高铁|印度高铁)/;

const LINE_KEYWORDS = [
  { id: 'chengyu-middle', name: '成渝中线高速铁路（400 预留试验段）', re: /成渝中线/ },
  { id: 'xiongshang-hsr', name: '雄商高速铁路（雄安—商丘）', re: /雄商高铁|雄商高速/ },
  { id: 'yukun-yungui', name: '渝昆高铁·云贵段（宜宾—昆明南）', re: /渝昆高铁|渝昆高速/ },
  { id: 'huyurong-beiyanjiang', name: '沪渝蓉沿江高铁·北沿江段（上海—南京—合肥）', re: /北沿江高铁|沪渝蓉.*北沿江|崇太长江隧道/ },
  { id: 'huyurong-hewu', name: '沪渝蓉沿江高铁·合武段（合肥—武汉）', re: /合武高铁|沪渝蓉.*合武/ },
  { id: 'huyurong-yifu', name: '沪渝蓉沿江高铁·宜涪段（宜昌—恩施—涪陵—重庆东）', re: /宜涪高铁|沪渝蓉.*宜涪/ },
  { id: 'chengdawan-hsr', name: '成达万高速铁路（成都—达州南—万州北）', re: /成达万/ },
  { id: 'xiyu-hsr', name: '西渝高速铁路·正线（西安东—安康西—达州南—重庆西）', re: /西渝高铁|西康高铁|康渝高铁/ },
  { id: 'xiyu-wanzhou-branch', name: '西渝高速铁路·万州支线（樊哙—开州—万州北）', re: /西渝.*万州|樊哙.*万州|开州站/ },
  { id: 'xishi-hsr', name: '西十高速铁路（西安—十堰）', re: /西十高铁|西十高速/ },
  { id: 'jinwei-weisu-hsr', name: '京沪二通道·津潍及潍宿高铁', re: /津潍高铁|潍宿高铁|京沪二通道/ },
  { id: 'tongsujiayong-hsr', name: '通苏嘉甬高速铁路（南通—苏州—嘉兴—宁波）', re: /通苏嘉甬/ },
  { id: 'guangzhan-hsr', name: '广湛高速铁路（广州—湛江）', re: /广湛高铁|广湛高速/ },
  { id: 'yanyu-hsr', name: '延榆高速铁路（延安—榆林）', re: /延榆高铁|延榆鄂/ },
  { id: 'baoyin-hsr', name: '包银高速铁路（包头—银川）', re: /包银高铁|包银高速/ },
  { id: 'sichuan-tibet-yalin', name: '川藏铁路·雅林段（雅安—林芝）', re: /川藏铁路/ },
  { id: 'huangbai-mixed', name: '黄百铁路（黄桶—百色·西部陆海新通道西线）', re: /黄百铁路/ },
  { id: 'luoruo-freight', name: '罗布泊至若羌铁路（新疆环塔货运干线）', re: /罗若铁路|罗布泊至若羌/ },
  { id: 'ruimei-mixed', name: '瑞梅铁路（瑞金—梅州）', re: /瑞梅铁路/ },
];

const BASE_MILESTONES = [
  { id: 'ms-xishi', line_id: 'xishi-hsr', line_name: '西十高速铁路（西安—十堰）', target_date: '2026-06', stage: 'joint_testing', title: '秦岭高桥隧干线联调联试与开通冲刺', design_speed: 350, status: 'under_construction' },
  { id: 'ms-guangzhan', line_id: 'guangzhan-hsr', line_name: '广湛高速铁路（广州—湛江）', target_date: '2026-06', stage: 'joint_testing', title: '湛江湾海底隧道段联调联试', design_speed: 350, status: 'under_construction' },
  { id: 'ms-xiongshang', line_id: 'xiongshang-hsr', line_name: '雄商高速铁路（雄安—商丘）', target_date: '2026-09', stage: 'joint_testing', title: '京港台通道北段联调联试', design_speed: 350, status: 'under_construction' },
  { id: 'ms-baoyin', line_id: 'baoyin-hsr', line_name: '包银高速铁路（包头—银川）', target_date: '2026-10', stage: 'joint_testing', title: '京兰通道西北段全线贯通', design_speed: 250, status: 'under_construction' },
  { id: 'ms-chengyu-mid', line_id: 'chengyu-middle', line_name: '成渝中线高速铁路（400 预留试验段）', target_date: '2027-12', stage: 'under_construction', title: 'CR450 400km/h 高标试验段预计建成', design_speed: 400, status: 'under_construction' },
  { id: 'ms-yukun', line_id: 'yukun-yungui', line_name: '渝昆高铁·云贵段（宜宾—昆明南）', target_date: '2027-12', stage: 'under_construction', title: '宜宾至昆明南全线通车目标', design_speed: 350, status: 'under_construction' },
  { id: 'ms-chengdawan', line_id: 'chengdawan-hsr', line_name: '成达万高速铁路（成都—达州南—万州北）', target_date: '2027-12', stage: 'under_construction', title: '川东北沿江北翼干线预计建成', design_speed: 350, status: 'under_construction' },
  { id: 'ms-xiyu', line_id: 'xiyu-hsr', line_name: '西渝高速铁路·正线及万州支线', target_date: '2028-12', stage: 'under_construction', title: '秦巴双山脉正线及樊哙—开州—万州北支线预计通车', design_speed: 350, status: 'under_construction' },
  { id: 'ms-beiyanjiang', line_id: 'huyurong-beiyanjiang', line_name: '沪渝蓉沿江高铁·北沿江段', target_date: '2028-12', stage: 'under_construction', title: '崇太长江隧道与上海—南京北—合肥南贯通', design_speed: 350, status: 'under_construction' },
  { id: 'ms-yifu', line_id: 'huyurong-yifu', line_name: '沪渝蓉沿江高铁·宜涪段', target_date: '2031-12', stage: 'preliminary_design', title: '宜昌北—恩施南—涪陵北—重庆东远期目标', design_speed: 350, status: 'planned' },
  { id: 'ms-yalin', line_id: 'sichuan-tibet-yalin', line_name: '川藏铁路·雅林段（雅安—林芝）', target_date: '2032-12', stage: 'under_construction', title: '横断山脉世纪工程远期建成目标', design_speed: 200, status: 'under_construction' },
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

function classifyNews(title, content) {
  const txt = `${title} ${content}`;
  if (/(开通运营|正式通车|正式开通|首发列车|建成通车)/.test(txt)) return 'opened';
  if (/(联调联试|试运行|动态验收|拉通试验)/.test(txt)) return 'joint_testing';
  if (/(可研批复|初步设计批复|环评批复|获批|核准)/.test(txt)) return 'approved';
  if (/(货运|重载|煤运|专列|班列|疏港)/.test(txt)) return 'freight';
  if (/(开工|贯通|合龙|铺轨|架梁|封顶)/.test(txt)) return 'construction';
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

export async function buildEdgeIntelPayload(requestUrl) {
  const results = await Promise.all(QUERIES.map((q) => fetchEastmoney(q)));
  const seen = new Set();
  const news = [];

  for (const list of results) {
    for (const item of list) {
      const title = stripHtml(item.title);
      if (!title || seen.has(title)) continue;
      if (!DOMESTIC_RE.test(title) || FOREIGN_NOISE_RE.test(title)) continue;
      seen.add(title);

      const summary = stripHtml(item.content).slice(0, 180) || title;
      const category = classifyNews(title, summary);
      const matched = LINE_KEYWORDS.filter((lk) => lk.re.test(`${title} ${summary}`));

      news.push({
        id: `edge-${item.code || simpleHash(title)}`,
        title,
        summary,
        source: stripHtml(item.mediaName) || '东方财富网',
        url: item.url || 'https://so.eastmoney.com/',
        published_at: item.date || new Date().toISOString().slice(0, 10),
        category,
        matched_line_ids: matched.map((m) => m.id),
        matched_line_names: matched.map((m) => m.name),
        confidence: category === 'opened' || category === 'joint_testing' ? 86 : 74,
      });
    }
  }

  // Fallback to deployed static snapshot if upstream timed out on edge node
  if (news.length === 0 && requestUrl) {
    try {
      const snapRes = await fetch(new URL('/data/intel-snapshot.json', requestUrl).toString());
      if (snapRes.ok) {
        return await snapRes.json();
      }
    } catch {
      // ignore fallback error
    }
  }

  news.sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));

  return {
    last_synced_at: new Date().toISOString(),
    total_fetched: news.length,
    news: news.slice(0, 30),
    milestones: BASE_MILESTONES,
    proposals: [],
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
    return jsonResponse(payload, 200, 'public, max-age=300, s-maxage=900');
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
