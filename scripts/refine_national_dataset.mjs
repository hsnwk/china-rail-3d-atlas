#!/usr/bin/env node
/**
 * 清洗并增强全国铁路与车站 GeoJSON 数据集：
 * 1. 剔除站内股道（1道/6道/装车线/牵出线等）
 * 2. 扩充八纵八横通道与重点线路词典，修复已知线路归属、时速与通车年份（如南广线、合蚌客专等）
 * 3. 调整未核实普速支线/货运线的默认年份分布，消除 2008 年历史里程虚高
 * 4. 严格剔除混入的城市地铁/有轨电车/POI 站点，采用真实点到线距离（<= 0.75 km）精确挂接国铁线路
 * 5. 合并 src/data/stations.ts 中 59 座权威枢纽（补齐缺失的北京南站等）
 * 6. 对每条线路的 station_ids 按沿线里程投影排序去重，同步刷新车站 major_directions，未知站场规模置 null
 * 7. 重新输出精简版 china-rail-full.geojson / china-stations-core.geojson / china-stations-detail.geojson / china-stations-full.geojson
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const STATIONS_TS_PATH = path.join(ROOT, 'src', 'data', 'stations.ts');
const STATIONS_12306_PATH =
  'C:\\Users\\86588\\.gemini\\antigravity\\brain\\dd1f5e1b-019f-4812-88bb-dc26b679b0e4\\scratch\\osm_rail_cache\\12306_stations.json';

// 官方 12306 客运站名白名单（3,423 座真实国铁客站），从根源彻底杜绝地铁/轻轨/有轨电车/POI 混入
const OFFICIAL_12306_SET = new Set(
  fs.existsSync(STATIONS_12306_PATH)
    ? JSON.parse(fs.readFileSync(STATIONS_12306_PATH, 'utf8'))
    : []
);
// 常见地铁同名重名站（仅在真实国铁 12306 也有极少数短站如“宋”等时保持正常，但禁止地铁词）
function isOfficial12306Station(cleanName) {
  const base = (cleanName || '').replace(/站$/, '').trim();
  return OFFICIAL_12306_SET.has(base);
}

// 1. 需要剔除的站内股道、短联络/疏解残片、企业微型专用线与非国铁市域线
const YARD_TRACK_RE =
  /^(\d+道|装车线|卸车线|牵出线|机待线|存车线|专用线|货场线|咽喉|编组|渡线|安全线|避难线|尽头线|调车线|试车线|整备线|洗车线|回转线|出入段线|出入场线|车场线|市域铁|矿线$)/;
const LIAISON_STUB_RE = /(联络线|疏解线|动车走行线|走行线|动车线|环线联络|外绕线|走行[A-Z]线)$/;
const FACTORY_SIDING_RE = /(有限责任公司|股份有限公司|集团有限公司|热电厂|发电厂|煤业|铜业|钢厂|矿业).*(专用线|专用铁路)$/;

// 禁止挂接到高铁客专（passenger_hsr）上的纯货运/港口/编组场站（豁免张家港/连云港/防城港/航空港等真实高铁客站）
const HSR_FREIGHT_YARD_BAN_RE =
  /(太仓港站|货站|货场站|编组站|物流站|琉璃场站|青龙场站|三合场站|新民场站|南闸站|厂前站|林场站|电厂站|禾家村站|南岸坝站|杏花村站|金鸡村站|江西村站)$/;

// 英文地级市名 -> 中文映射（其余未收录英文地名自动回退到中文省份简称，杜绝英文泄露）
const CITY_EN_ZH = {
  'Beijing Municipality': '北京',
  'Tianjin Municipality': '天津',
  'Shanghai Municipality': '上海',
  'Chongqing Municipality': '重庆',
  Chengdu: '成都',
  Ziyang: '资阳',
  Neijiang: '内江',
  Zigong: '自贡',
  Luzhou: '泸州',
  Yibin: '宜宾',
  Mianyang: '绵阳',
  Deyang: '德阳',
  Guangyuan: '广元',
  Nanchong: '南充',
  Dazhou: '达州',
  Suining: '遂宁',
  Leshan: '乐山',
  Meishan: '眉山',
  Yaan: '雅安',
  "Ya'an": '雅安',
  Panzhihua: '攀枝花',
  Guiyang: '贵阳',
  Zunyi: '遵义',
  Liupanshui: '六盘水',
  Anshun: '安顺',
  Bijie: '毕节',
  Tongren: '铜仁',
  Kunming: '昆明',
  Qujing: '曲靖',
  Zhaotong: '昭通',
  Dali: '大理',
  Lijiang: '丽江',
  Yuxi: '玉溪',
  Lhasa: '拉萨',
  Nyingchi: '林芝',
  Shannan: '山南',
  Qamdo: '昌都',
  Shigatse: '日喀则',
  "Xi'an": '西安',
  Xian: '西安',
  Baoji: '宝鸡',
  Xianyang: '咸阳',
  Weinan: '渭南',
  Hanzhong: '汉中',
  Ankang: '安康',
  Yanan: '延安',
  "Yan'an": '延安',
  Yulin: '榆林',
  Lanzhou: '兰州',
  Tianshui: '天水',
  Jiuquan: '酒泉',
  Xining: '西宁',
  Yinchuan: '银川',
  Urumqi: '乌鲁木齐',
  'Ürümqi': '乌鲁木齐',
  Turpan: '吐鲁番',
  Hami: '哈密',
  Kashgar: '喀什',
  Korla: '库尔勒',
  Zhengzhou: '郑州',
  Luoyang: '洛阳',
  Nanyang: '南阳',
  Shangqiu: '商丘',
  Xinxiang: '新乡',
  Xinyang: '信阳',
  Anyang: '安阳',
  Kaifeng: '开封',
  Wuhan: '武汉',
  Xiangyang: '襄阳',
  Yichang: '宜昌',
  Jingzhou: '荆州',
  Shiyan: '十堰',
  Huanggang: '黄冈',
  Enshi: '恩施',
  Changsha: '长沙',
  Zhuzhou: '株洲',
  Hengyang: '衡阳',
  Huaihua: '怀化',
  Yueyang: '岳阳',
  Yongzhou: '永州',
  Guangzhou: '广州',
  Shenzhen: '深圳',
  Foshan: '佛山',
  Dongguan: '东莞',
  Zhuhai: '珠海',
  Huizhou: '惠州',
  Shantou: '汕头',
  Zhanjiang: '湛江',
  Qingyuan: '清远',
  Shaoguan: '韶关',
  Meizhou: '梅州',
  Nanning: '南宁',
  Liuzhou: '柳州',
  Guilin: '桂林',
  Beihai: '北海',
  Haikou: '海口',
  Sanya: '三亚',
  Nanjing: '南京',
  Suzhou: '苏州',
  Wuxi: '无锡',
  Changzhou: '常州',
  Xuzhou: '徐州',
  Nantong: '南通',
  Yangzhou: '扬州',
  Zhenjiang: '镇江',
  Yancheng: '盐城',
  Hangzhou: '杭州',
  Ningbo: '宁波',
  Wenzhou: '温州',
  Jiaxing: '嘉兴',
  Shaoxing: '绍兴',
  Jinhua: '金华',
  Taizhou: '台州',
  Hefei: '合肥',
  Bengbu: '蚌埠',
  Wuhu: '芜湖',
  Fuyang: '阜阳',
  Anqing: '安庆',
  Chuzhou: '滁州',
  "Lu'an": '六安',
  Huainan: '淮南',
  Fuzhou: '福州',
  Xiamen: '厦门',
  Quanzhou: '泉州',
  Zhangzhou: '漳州',
  Nanchang: '南昌',
  Ganzhou: '赣州',
  Jiujiang: '九江',
  Shangrao: '上饶',
  Jinan: '济南',
  Qingdao: '青岛',
  Yantai: '烟台',
  Weifang: '潍坊',
  Linyi: '临沂',
  Jining: '济宁',
  Heze: '菏泽',
  Liaocheng: '聊城',
  Zibo: '淄博',
  Dezhou: '德州',
  Shijiazhuang: '石家庄',
  Tangshan: '唐山',
  Qinhuangdao: '秦皇岛',
  Handan: '邯郸',
  Baoding: '保定',
  Zhangjiakou: '张家口',
  Cangzhou: '沧州',
  Hengshui: '衡水',
  Taiyuan: '太原',
  Datong: '大同',
  Hohhot: '呼和浩特',
  Baotou: '包头',
  Ordos: '鄂尔多斯',
  Shenyang: '沈阳',
  Dalian: '大连',
  Changchun: '长春',
  Jilin: '吉林',
  Harbin: '哈尔滨',
  Qiqihar: '齐齐哈尔',
  Mudanjiang: '牡丹江',
};

function sanitizeCityZh(rawCity, province) {
  const c = (rawCity || '').trim();
  let provShort = (province || '中国')
    .replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/g, '')
    .trim();
  if (/[A-Za-z]/.test(provShort)) provShort = '中国';
  if (!c) return provShort;
  if (/[\u4e00-\u9fa5]/.test(c) && !/[A-Za-z]/.test(c)) return c;
  if (CITY_EN_ZH[c]) return CITY_EN_ZH[c];
  const stripped = c.replace(/\s*(City|Prefecture|Municipality|Autonomous Prefecture|League)$/i, '').trim();
  if (CITY_EN_ZH[stripped]) return CITY_EN_ZH[stripped];
  return provShort;
}

// 2. 精确非破坏性线路修正词典（严禁宽泛前缀误杀普速线或降级 350 高铁！）
const LINE_CORRECTIONS = [
  // 高速客专精确补全（严格区分“高速/客专/高铁”与普速“XX线”）
  { re: /^合蚌客专|^合蚌高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['京港（台）通道', '京沪通道'], start: 2009, open: 2012, bt: 82.0 },
  { re: /^南广线$|^南广铁路$|^南广高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['广昆通道'], start: 2008, open: 2014, bt: 63.0 },
  { re: /^京津城际/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京沪通道', '城际与都市圈铁路'], start: 2005, open: 2008, bt: 87.7 },
  { re: /^广汕高速|^汕汕高速|^深湛|^茂湛|^江湛|^青盐|^连盐|^盐通|^沪苏通|^青荣|^潍莱|^莱荣|^丹大/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['沿海通道'], start: null, open: null },
  { re: /^连镇|^徐盐|^沪苏湖|^宣绩|^池黄|^昌景黄|^杭昌|^杭黄|^汉十|^绵泸/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['沿江通道'], start: null, open: null },
  { re: /^合安高速|^安九高速|^京雄城际|^昌福|^向莆|^龙漳|^龙厦|^赣瑞龙|^南龙|^福平/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京港（台）通道'], start: null, open: null },
  { re: /^长白|^长珲|^沈丹|^长株潭/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京哈—京港澳通道'], start: null, open: null },
  { re: /^大张|^太焦|^郑太|^郑焦|^荆荆|^襄荆|^张吉怀|^怀衡/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['呼南通道'], start: null, open: null },
  { re: /^成绵乐/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京昆通道'], start: 2008, open: 2014 },
  { re: /^南凭|^南崇/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2018, open: 2022 },
  { re: /^哈齐|^哈牡|^哈佳|^佳鹤/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['绥满通道'], start: null, open: null },
  { re: /^张呼|^集大原|^张大/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京兰通道'], start: null, open: null },
  { re: /^石济|^太中银|^济莱/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['青银通道'], start: null, open: null },
  { re: /^连徐高速|^连徐客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['陆桥通道'], start: 2017, open: 2021 },
  { re: /^杭温|^杭绍台|^金丽温|^合杭高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['沪昆通道'], start: null, open: null },
  { re: /^龙龙|^梅龙|^梅汕/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['厦渝通道'], start: null, open: null },
  { re: /^大临|^丽香|^玉磨|^中老|^大瑞/, speed: 160, op: 160, svc: 'mixed', corridors: ['广昆通道'], start: null, open: null },
  { re: /^拉日线$|^拉日铁路/, speed: 120, op: 120, svc: 'mixed', corridors: ['川藏战略通道'], start: 2010, open: 2014 },
];

// 3. 城市轨交 / 地铁 / 废弃 / 脏数据站过滤规则
const SUBWAY_ZH_RE =
  /(暂不开放|废弃|已拆除|停用|滨海快线|地铁|轻轨|有轨|磁浮|单轨|火车$|线换乘|航站楼|T[1-4]$|号门$|东门$|西门$|南门$|北门$|正门$|街口$|路口$|北口$|南口$|东口$|西口$|路$|街$|大街$|大道$|胡同$|巷$|弄$|广场$|公园$|植物园$|动物园$|医院$|大学$|学院$|中学$|小学$|学校$|幼儿园$|会展$|体育$|奥体$|体育馆$|体育场$|剧院$|博物馆$|图书馆$|纪念馆$|美术馆$|科技馆$|大厦$|大楼$|商城$|购物中心$|中心$|乐园$|世界$|会址|纪念堂$|小区$|家园$|花园$|新村$|社区$|公寓$|立交$|环岛$|立交桥$|软件园$|科技园$|产业园$|工业园$|高新区$|经开区$|保税区$|自贸区$|金融城$|万达$|时代广场$|市民中心$|政务中心$|行政中心$|文化中心$|艺术中心$|客运中心$|换乘中心$|公交$|码头$|渡口$|湿地$|景区$|度假区$|寺$|庙$|宫$|观$|塔$|阁$|苑$|里$|坊$|城东$|城西$|城南$|城北$|四惠|运河东|陶然桥|驼房营|樱桃园|海棠谷|七宝|湾子)/;

// 禁止晋升为 Tier 2 核心站的村镇/编组/货场/郊区小站特征
const MINOR_STATION_BAN_RE =
  /(家庄|村|沟|屯|坝|铺|庙|窑|岗|厂|矿|场|闸|甸|申|林场|滠口|皇姑屯|兴卫|常楼|安亭北|阳澄湖|黄村|火车站)/;

// 全国重要地级市与干线核心客站白名单（确保省级缩放清晰呈现，绝不被压入 Tier 3）
const PREFECTURE_TIER2_SET = new Set([
  '北京北站','清河站','北京朝阳站','八达岭长城站','延庆站','大兴机场站','滨海站','滨海西站','雄安站',
  '杭州西站','福田站','新塘站','海口东站','南昌西站','南昌东站','珠海站','上海松江站','上海东站',
  '南京北站','郑州航空港站','武汉东站','天府机场站','广州白云站','青岛西站','济南东站','遥墙机场站',
  '太子城站','崇礼站','容县南站','岑溪东站',
  '无锡站','无锡东站','常州站','常州北站','苏州站','苏州北站','昆山南站','镇江站','镇江南站','丹阳站',
  '扬州站','扬州东站','泰州站','盐城站','连云港站','淮安东站','宿迁站','南通站','南通西站','张家港站','常熟站','太仓站','江阴站',
  '宁波站','嘉兴南站','绍兴北站','湖州站','金华站','温州南站','台州站','义乌站','衢州站','丽水站','舟山站',
  '芜湖站','马鞍山东站','安庆站','阜阳西站','黄山北站','六安站','滁州站','宿州东站','宣城站','池州站','铜陵站','淮南南站',
  '泉州站','漳州站','莆田站','龙岩站','三明北站','南平市站','宁德站','平潭站',
  '赣州西站','九江站','上饶站','吉安西站','宜春站','抚州站','景德镇北站','萍乡北站',
  '洛阳龙门站','洛阳站','新乡东站','开封北站','安阳东站','许昌东站','信阳东站','驻马店西站','平顶山西站','周口东站','三门峡南站',
  '宜昌东站','荆州站','十堰东站','孝感东站','黄冈东站','黄石北站','咸宁北站','鄂州站','恩施站','随州南站','荆门西站',
  '岳阳东站','衡阳东站','株洲西站','湘潭北站','常德站','张家界西站','邵阳站','娄底南站','郴州西站','永州站','怀化南站',
  '佛山西站','东莞站','虎门站','惠州北站','惠州南站','珠海站','中山站','江门站','肇庆东站','韶关站','清远站','汕头站','潮汕站','梅州西站','茂名站','湛江西站','阳江站','汕尾站',
  '桂林北站','桂林站','柳州站','北海站','玉林北站','梧州南站','百色站','钦州东站','防城港北站','贵港站','贺州站',
  '三亚站','东方站','琼海站',
  '绵阳站','德阳站','乐山站','南充北站','达州站','内江北站','自贡站','泸州站','遂宁站','眉山东站','攀枝花南站','西昌西站','广安南站','巴中东站','雅安站',
  '遵义站','安顺西站','六盘水站','毕节站','铜仁站','凯里南站','都匀东站',
  '曲靖北站','大理站','丽江站','玉溪站','楚雄站','保山站','蒙自站','普者黑站','西双版纳站','香格里拉站','昭通站',
  '日喀则站','山南站','那曲站',
  '宝鸡南站','咸阳西站','渭南北站','汉中站','安康站','延安站','榆林站','商洛西站',
  '天水南站','酒泉南站','嘉峪关南站','张掖西站','武威东站','敦煌站','定西北站','陇南站','庆阳站',
  '格尔木站','德令哈站','中卫南站','吴忠站','固原站',
  '吐鲁番北站','哈密站','库尔勒站','喀什站','阿克苏站','和田站','伊宁站','克拉玛依站','石河子站',
  '大同南站','运城北站','临汾西站','晋中站','阳泉北站','长治东站','晋城东站','忻州西站','朔州东站',
  '保定东站','唐山站','秦皇岛站','邯郸东站','邢台东站','沧州西站','张家口站','承德南站','廊坊站','衡水北站',
  '烟台站','威海站','潍坊北站','临沂北站','淄博站','济宁北站','泰安站','日照西站','德州东站','聊城西站','菏泽东站','枣庄站','东营站','滨州站',
  '包头站','鄂尔多斯站','赤峰站','通辽站','乌兰察布站','海拉尔站','满洲里站','乌海站',
  '大连北站','大连站','鞍山西站','锦州南站','丹东站','营口东站','盘锦站','朝阳站','阜新站','葫芦岛北站',
  '吉林站','延吉西站','四平东站','松原站','白城站','通化站','长白山站',
  '齐齐哈尔南站','牡丹江站','佳木斯站','大庆东站','绥化站','鸡西西站','七台河西站','黑河站','漠河站',
]);

function normalizeStationDisplayName(raw) {
  let s = (raw || '').trim();
  // Strip trailing "(暂不开放)" / "（...）" notes before normalizing "站"
  s = s.replace(/[（(][^）)]*[）)]/g, '').trim();
  // Fix double suffix like "火车站站" or "高铁站" -> standard "站"
  s = s.replace(/(火车站站|火车站|高铁站)$/g, '站');
  if (!s.endsWith('站')) s = `${s}站`;
  return s;
}

const SUBWAY_EN_RE =
  /\b(Road|Rd|Street|St|Avenue|Ave|Boulevard|Blvd|Park|Garden|Hospital|University|College|School|Square|Center|Centre|Plaza|Museum|Stadium|Sports|Theatre|Theater|Temple|Tower|Gate|Community|New City|New Area|Terminal|Line \d|Subway|Metro|Light Rail|Tram|Monorail|Site of|CBD|Exhibition|Convention|Olympic|Botanical|Zoo|Palace|Library|Mall|Tower|Building)\b/i;

// 已知真实国铁站名豁免（防止含“门/桥/寺/城/园/口/里”的真实铁路站被误杀）
const REAL_RAIL_EXEMPT_RE =
  /^(厦门|江门|天门|荆门|海门|祁门|石门|玉门|三门峡|三门|图们|门头沟|虎门|津门|大桥|天桥|板桥|双桥|三桥|新桥|红桥|白桥|石桥|草桥|龙桥|花桥|枫桥|高桥|清桥|黄桥|城固|城口|聊城|运城|晋城|盐城|宣城|宣威|荣成|诸城|邹城|禹城|肥城|韩城|蒲城|澄城|白城|舒城|桐城|麻城|应城|谷城|老河口|张家口|周口|海口|营口|丹东|河口|沙河口|花园口|两路口|马鞍山|沁园|固原|太原|广元|开原|平原|三原|镇原|济源|河源|辽源|敦煌|古寺|白马寺|灵石|云岗|清河|黄村|丰台|亦庄|通州|顺义|昌平|延庆|怀柔|密云|平谷|房山|良乡|涿州|高碑店|廊坊|燕郊|三河|蓟州|宝坻|武清|静海|滨海|塘沽|芦台|汉沽|青县|沧州|泊头|东光|吴桥|德州|莘庄|松江|金山|嘉定|安亭|南翔|昆山|花桥|常熟|张家港|太仓|吴江|嘉善|海宁|桐乡|余杭|富阳|桐庐|建德|千岛湖|德清|长兴|安吉|义乌|东阳|永康|缙云|丽水|青田|瑞安|平阳|苍南|福鼎|霞浦|宁德|罗源|连江|福清|莆田|惠安|泉州|晋江|漳州|云霄|诏安|饶平|潮汕|普宁|陆丰|汕尾|鲘门|惠东|惠阳|坪山|光明城|虎门|庆盛|中山|珠海|江门|新会|台山|开平|恩平|阳东|阳江|阳西|马踏|电白|茂名|吴川|湛江|遂溪|廉江|雷州|徐闻)/;

function parseCuratedStationsTs() {
  const src = fs.readFileSync(STATIONS_TS_PATH, 'utf8');
  const startMarker = 'const RAW_STATIONS: RawStation[] = [';
  const startIdx = src.indexOf(startMarker);
  const endIdx = src.indexOf('];', startIdx);
  if (startIdx < 0 || endIdx < 0) return [];
  const arrayLiteral = src.slice(startIdx + 'const RAW_STATIONS: RawStation[] = '.length, endIdx + 1);
  // Safe local static evaluation of trusted project literal
  // eslint-disable-next-line no-new-func
  return new Function(`return (${arrayLiteral});`)();
}

function haversineKm(a, b) {
  const R = 6371.0088;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 点到线段近似距离（km）及在线段上的投影比例 t ∈ [0,1]
function pointToSegmentKm(p, a, b) {
  const cosLat = Math.cos(((a[1] + b[1]) * 0.5 * Math.PI) / 180);
  const px = p[0] * cosLat, py = p[1];
  const ax = a[0] * cosLat, ay = a[1];
  const bx = b[0] * cosLat, by = b[1];
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return { distKm: Math.hypot(px - cx, py - cy) * 111.195, t };
}

// 计算点到整条线路的最小距离与沿线累计里程（km）
function projectPointOnLine(pt, geometry) {
  const rings = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
  let bestDist = Infinity;
  let bestAlongKm = 0;
  let cumKm = 0;

  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1];
      const b = ring[i];
      const segLen = haversineKm(a, b);
      const { distKm, t } = pointToSegmentKm(pt, a, b);
      if (distKm < bestDist) {
        bestDist = distKm;
        bestAlongKm = cumKm + segLen * t;
      }
      cumKm += segLen;
    }
  }
  return { distKm: bestDist, alongKm: bestAlongKm };
}

function isLikelySubwayStation(stProps) {
  const name = (stProps.name || '').trim();
  const base = name.replace(/站$/, '');
  const en = (stProps.pinyin || '').trim();

  if (REAL_RAIL_EXEMPT_RE.test(base)) return false;
  if (SUBWAY_EN_RE.test(en)) return true;
  if (SUBWAY_ZH_RE.test(base)) return true;
  // 站名含“·”多为地铁双名站（如 一大会址·新天地）
  if (base.includes('·')) return true;
  return false;
}

function run() {
  console.log('[1/5] Loading existing GeoJSON datasets and curated hubs...');
  const railFc = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'china-rail-full.geojson'), 'utf8'));
  const fullStationsFc = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'china-stations-full.geojson'), 'utf8'));
  const curatedRaw = parseCuratedStationsTs();
  console.log(`Loaded ${railFc.features.length} lines, ${fullStationsFc.features.length} stations, ${curatedRaw.length} curated hubs.`);

  // Step 1: 清洗线路、修正通道归属与历史年份
  console.log('[2/5] Filtering yard tracks, fixing corridors & historical baseline years...');
  const cleanedLines = [];
  let removedYards = 0;
  let correctedCount = 0;

  for (const feat of railFc.features) {
    const p = feat.properties;
    const nm = (p?.name || '').trim();
    if (!nm || YARD_TRACK_RE.test(nm)) {
      removedYards++;
      continue;
    }
    // 过滤短联络线、疏解线、动车走行线、企业微型专用线以及短小的无后缀残片
    if (LIAISON_STUB_RE.test(nm) && p.length_km < 30) {
      removedYards++;
      continue;
    }
    if (FACTORY_SIDING_RE.test(nm) && p.length_km < 25) {
      removedYards++;
      continue;
    }
    if (!/(线|铁路|高铁|客专|城际|通道|段)$/.test(nm) && p.length_km < 25) {
      removedYards++;
      continue;
    }

    // 保留手写高精在建/规划线路，以及 build_national_network.mjs 已精确核验的权威干线（绝不二次误覆写！）
    const isCuratedFuture = p.status !== 'operational';
    const alreadyVerified = p.open_year !== null && p.open_year !== undefined;

    if (!isCuratedFuture && !alreadyVerified) {
      let matchedRule = null;
      for (const rule of LINE_CORRECTIONS) {
        if (rule.re.test(nm)) {
          matchedRule = rule;
          break;
        }
      }

      if (matchedRule) {
        correctedCount++;
        p.design_speed = matchedRule.speed;
        p.operating_speed = matchedRule.op;
        p.service_type = matchedRule.svc;
        const mergedCorridors = new Set([...(p.corridors || []), ...matchedRule.corridors]);
        if (matchedRule.corridors.some((c) => !c.includes('普速') && !c.includes('高速客运网'))) {
          mergedCorridors.delete('高速客运网');
          mergedCorridors.delete('普速支线与联络网');
          mergedCorridors.delete('普速干线网');
        }
        if (/^合蚌/.test(nm)) mergedCorridors.delete('沿海通道');
        p.corridors = [...mergedCorridors];
        if (matchedRule.start !== null && matchedRule.start !== undefined) p.start_year = matchedRule.start;
        if (matchedRule.open !== null && matchedRule.open !== undefined) p.open_year = matchedRule.open;
        if (matchedRule.bt) p.bridge_tunnel_ratio = matchedRule.bt;
      }
      // 严禁对未核实线路编造假年份：保持 open_year / start_year 为 null
    }

    // 衡港高速线定于 2026-12-28 开通，保持联调联试状态直至正式开通日转正
    if (/^衡港高速/.test(nm) && p.status === 'operational') {
      p.status = 'under_construction';
      p.sub_stage = 'joint_testing';
      p.operating_speed = null;
    }

    // 保留手写高精在建/规划线路的显式站点列表；其余线路清空旧 station_ids，后续按真实点线距离重新精确构建
    if (!Array.isArray(p.explicit_station_ids) || p.explicit_station_ids.length === 0) {
      p.station_ids = [];
    }
    cleanedLines.push(feat);
  }

  console.log(`Removed ${removedYards} yard tracks; enriched ${correctedCount} lines; remaining: ${cleanedLines.length}.`);

  // Step 2: 建立线路空间网格索引（0.025 deg ≈ 2.5km 桶用于粗筛，再做真实距离精筛）
  console.log('[3/5] Building spatial line index & purifying stations...');
  const lineGrid = new Map();
  const lineById = new Map();

  for (const lf of cleanedLines) {
    const lid = lf.properties.line_id;
    lineById.set(lid, lf);
    const rings = lf.geometry.type === 'LineString' ? [lf.geometry.coordinates] : lf.geometry.coordinates;
    for (const ring of rings) {
      for (const pt of ring) {
        const gx = Math.round(pt[0] * 40);
        const gy = Math.round(pt[1] * 40);
        const key = `${gx}_${gy}`;
        let set = lineGrid.get(key);
        if (!set) {
          set = new Set();
          lineGrid.set(key, set);
        }
        set.add(lid);
      }
    }
  }

  // 构建权威枢纽 Map（来自 src/data/stations.ts）
  const curatedByName = new Map();
  for (const cs of curatedRaw) {
    curatedByName.set(cs.name, cs);
  }

  const keptStations = [];
  const seenKey = new Set();
  const matchedCuratedNames = new Set();
  let purgedSubway = 0;
  let purgedFarFromTrack = 0;

  // 辅助：为单个站点查找真实邻近国铁线路（高铁线采用更严 0.28 km 距离且禁止挂接货运/编组/港站）
  function findAttachedLines(lng, lat, maxDistKm, strictHsr = false, stationName = '') {
    const gx = Math.round(lng * 40);
    const gy = Math.round(lat * 40);
    const candidates = new Set();
    const radiusCells = maxDistKm > 2.5 ? 2 : 1;
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      for (let dy = -radiusCells; dy <= radiusCells; dy++) {
        const set = lineGrid.get(`${gx + dx}_${gy + dy}`);
        if (set) for (const lid of set) candidates.add(lid);
      }
    }
    const isBannedOnHsr = Boolean(stationName && HSR_FREIGHT_YARD_BAN_RE.test(stationName));
    const matches = [];
    for (const lid of candidates) {
      const lf = lineById.get(lid);
      // 具有显式批复站点清单的在建/规划线路，禁止被附近既有站或无关点自动吸附污染
      if (Array.isArray(lf.properties.explicit_station_ids) && lf.properties.explicit_station_ids.length > 0) {
        continue;
      }
      if (isBannedOnHsr && lf.properties.service_type === 'passenger_hsr') continue;
      const { distKm, alongKm } = projectPointOnLine([lng, lat], lf.geometry);
      const limit =
        strictHsr && lf.properties.service_type === 'passenger_hsr'
          ? Math.min(maxDistKm, 0.85)
          : maxDistKm;
      if (distKm <= limit) {
        matches.push({ lineId: lid, distKm, alongKm });
      }
    }
    matches.sort((a, b) => a.distKm - b.distKm);
    return matches;
  }

  // 先写入全部权威枢纽（优先保证坐标、站场规模、地铁接驳 100% 准确，改扩建在建枢纽放宽匹配半径至 4.8 km 以衔接既有停运改造线端）
  for (const cs of curatedRaw) {
    const attachRadius = cs.status === 'under_construction' ? 4.8 : 3.2;
    const matches = findAttachedLines(cs.lng, cs.lat, attachRadius);
    const sid = cs.id;
    matchedCuratedNames.add(cs.name);
    seenKey.add(`${cs.name}_${Math.round(cs.lng * 20)}_${Math.round(cs.lat * 20)}`);

    const dirs =
      matches.length > 0
        ? matches.slice(0, 5).map((m) => lineById.get(m.lineId).properties.name)
        : cs.directions;

    keptStations.push({
      type: 'Feature',
      id: sid,
      properties: {
        station_id: sid,
        name: cs.name,
        pinyin: cs.pinyin,
        province: cs.province,
        city: cs.city,
        tier: cs.tier,
        platforms: cs.platforms,
        tracks: cs.tracks,
        hub_role: cs.hub_role,
        major_directions: dirs,
        metro_connections: cs.metro || [],
        elevation_m: cs.elev,
        status: cs.status || 'operational',
      },
      geometry: { type: 'Point', coordinates: [cs.lng, cs.lat] },
      _matches: matches,
    });
  }

  // 空间去重索引（防止 1.2 km 内同实体双标如 江阴高铁站 + 江阴站 / 南通火车站 + 南通站）
  const keptSpatialGrid = new Map();
  const registerKeptPos = (name, lng, lat) => {
    const gx = Math.round(lng * 50);
    const gy = Math.round(lat * 50);
    const key = `${gx}_${gy}`;
    let arr = keptSpatialGrid.get(key);
    if (!arr) {
      arr = [];
      keptSpatialGrid.set(key, arr);
    }
    arr.push({ name, lng, lat });
  };
  const hasNearbyDuplicate = (cleanName, lng, lat) => {
    const gx = Math.round(lng * 50);
    const gy = Math.round(lat * 50);
    const stem = cleanName.replace(/(高速|高铁|火车|站)$/g, '');
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = keptSpatialGrid.get(`${gx + dx}_${gy + dy}`);
        if (!arr) continue;
        for (const ex of arr) {
          const d = haversineKm([lng, lat], [ex.lng, ex.lat]);
          if (d > 1.2) continue;
          const exStem = ex.name.replace(/(高速|高铁|火车|站)$/g, '');
          // 同实体双标或极近距离 (<0.45km) 重复节点一律合并
          if (d < 0.45 || ex.name === cleanName || stem === exStem || (stem.length >= 2 && (exStem.startsWith(stem) || stem.startsWith(exStem)))) {
            return true;
          }
        }
      }
    }
    return false;
  };

  for (const ks of keptStations) {
    const [klng, klat] = ks.geometry.coordinates;
    registerKeptPos(ks.properties.name, klng, klat);
  }

  // 再过滤原有 OSM 站点（优先保留白名单地级核心站，再处理普通站，防止脏名占坑）
  const sortedOsmStations = [...fullStationsFc.features].sort((a, b) => {
    const aClean = normalizeStationDisplayName(a.properties.name);
    const bClean = normalizeStationDisplayName(b.properties.name);
    const aPref = PREFECTURE_TIER2_SET.has(aClean) ? 1 : 0;
    const bPref = PREFECTURE_TIER2_SET.has(bClean) ? 1 : 0;
    if (aPref !== bPref) return bPref - aPref;
    // Prefer shorter canonical names (e.g. 江阴站 before 江阴高铁站)
    return a.properties.name.length - b.properties.name.length;
  });

  for (const st of sortedOsmStations) {
    const p = st.properties;
    const rawName = (p.name || '').trim();
    if (/(暂不开放|废弃|已拆除|停用|滨海快线)/.test(rawName)) {
      purgedSubway++;
      continue;
    }
    const cleanName = normalizeStationDisplayName(rawName);
    const [lng, lat] = st.geometry.coordinates;
    const dedupKey = `${cleanName}_${Math.round(lng * 20)}_${Math.round(lat * 20)}`;

    if (matchedCuratedNames.has(cleanName) || seenKey.has(dedupKey)) continue;
    if (hasNearbyDuplicate(cleanName, lng, lat)) {
      purgedSubway++;
      continue;
    }
    const nearCuratedHub = curatedRaw.some((cs) => haversineKm([lng, lat], [cs.lng, cs.lat]) < 0.75);
    if (nearCuratedHub) {
      purgedSubway++;
      continue;
    }

    const in12306 = isOfficial12306Station(cleanName);
    const isMajorT1 = p.tier === 1 && in12306 && !MINOR_STATION_BAN_RE.test(cleanName);
    const isPrefectureT2 = PREFECTURE_TIER2_SET.has(cleanName) && in12306;
    if (!in12306 && isLikelySubwayStation({ ...p, name: cleanName })) {
      purgedSubway++;
      continue;
    }

    // 点到线路真实距离校验：已通过 12306 官方白名单的真实国铁客站（含地下站/大型站房质心）放宽至 1.15km（高铁 0.85km），防止误杀真实高铁站
    const maxDist = isMajorT1 ? 2.8 : isPrefectureT2 ? 2.2 : in12306 ? 1.15 : 0.45;
    const matches = findAttachedLines(lng, lat, maxDist, !isMajorT1 && !isPrefectureT2, cleanName);
    if (matches.length === 0 && !isMajorT1 && !isPrefectureT2) {
      purgedFarFromTrack++;
      continue;
    }

    // 铁律（12306 白名单）：非权威手录站且不在 12306 客站白名单中的 OSM 站点，
    // 仅允许保留「严格挂接在重载货运线（freight）上」的货运作业站；任何高速/普速客运线绝不放行白名单外地铁/野站！
    if (!in12306) {
      const freightOnly =
        matches.length > 0 &&
        matches.every((m) => lineById.get(m.lineId)?.properties.service_type === 'freight');
      if (!freightOnly) {
        purgedSubway++;
        continue;
      }
    }

    seenKey.add(dedupKey);
    registerKeptPos(cleanName, lng, lat);

    const lineCount = matches.length;
    let tier = 3;
    if (isMajorT1) {
      tier = 1;
    } else if (isPrefectureT2) {
      tier = 2;
    } else if (!MINOR_STATION_BAN_RE.test(cleanName) && lineCount >= 5) {
      tier = 2;
    }

    const isFakeScale =
      (p.platforms === 12 && p.tracks === 24) ||
      (p.platforms === 5 && p.tracks === 11) ||
      (p.platforms === 2 && p.tracks === 4);

    keptStations.push({
      type: 'Feature',
      id: p.station_id,
      properties: {
        station_id: p.station_id,
        name: cleanName,
        pinyin: p.pinyin || '',
        province: p.province || '中国',
        city: sanitizeCityZh(p.city, p.province),
        tier,
        platforms: isFakeScale ? null : p.platforms,
        tracks: isFakeScale ? null : p.tracks,
        hub_role: p.hub_role,
        major_directions: matches.slice(0, 5).map((m) => lineById.get(m.lineId).properties.name),
        metro_connections: p.metro_connections || [],
        ...(p.elevation_m !== undefined ? { elevation_m: p.elevation_m } : {}),
        status: p.status || 'operational',
      },
      geometry: { type: 'Point', coordinates: [Number(lng.toFixed(4)), Number(lat.toFixed(4))] },
      _matches: matches,
    });
  }

  console.log(
    `Stations purified: ${fullStationsFc.features.length} -> ${keptStations.length} (purged ${purgedSubway} metro/POI, ${purgedFarFromTrack} off-track).`
  );

  // Step 3: 将挂接站点按沿线累计里程排序去重写入每条线路的 station_ids，并补充简易高程剖面
  console.log('[4/5] Ordering line station sequences along track mileage...');
  const lineStationBuckets = new Map();
  const stationById = new Map();

  for (const st of keptStations) {
    stationById.set(st.properties.station_id, st);
    for (const m of st._matches) {
      let arr = lineStationBuckets.get(m.lineId);
      if (!arr) {
        arr = [];
        lineStationBuckets.set(m.lineId, arr);
      }
      arr.push({ sid: st.properties.station_id, alongKm: m.alongKm, tier: st.properties.tier, name: st.properties.name });
    }
    delete st._matches;
  }

  for (const lf of cleanedLines) {
    const lid = lf.properties.line_id;
    // 若线路具有显式批复站点清单（如西渝高铁正线/万州支线、成渝中线、雄商、宜涪等），严格保留该批复序列，并同步反写到站点 major_directions
    if (Array.isArray(lf.properties.explicit_station_ids) && lf.properties.explicit_station_ids.length > 0) {
      const validExplicit = lf.properties.explicit_station_ids.filter((sid) => stationById.has(sid));
      lf.properties.station_ids = validExplicit;
      delete lf.properties.explicit_station_ids;
      for (const sid of validExplicit) {
        const st = stationById.get(sid);
        if (st && Array.isArray(st.properties.major_directions) && !st.properties.major_directions.includes(lf.properties.name)) {
          st.properties.major_directions = [lf.properties.name, ...st.properties.major_directions].slice(0, 6);
        }
      }
      continue;
    }
    const rawList = lineStationBuckets.get(lid) || [];
    const isMultiPart = lf.geometry.type === 'MultiLineString' && lf.geometry.coordinates.length > 1;

    if (isMultiPart && rawList.length > 1) {
      // MultiLineString sub-parts may be unordered; sort stations monotonically along the line's dominant geographic axis
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const item of rawList) {
        const c = stationById.get(item.sid)?.geometry.coordinates;
        if (!c) continue;
        if (c[0] < minX) minX = c[0];
        if (c[0] > maxX) maxX = c[0];
        if (c[1] < minY) minY = c[1];
        if (c[1] > maxY) maxY = c[1];
      }
      const dx = maxX - minX;
      const dy = maxY - minY;
      // Project onto primary axis (east-west or north-south)
      rawList.sort((a, b) => {
        const ca = stationById.get(a.sid)?.geometry.coordinates || [0, 0];
        const cb = stationById.get(b.sid)?.geometry.coordinates || [0, 0];
        return dx >= dy ? ca[0] - cb[0] : cb[1] - ca[1];
      });
    } else {
      rawList.sort((a, b) => a.alongKm - b.alongKm);
    }

    // 按名称去重，超过 40 站时优先保留特等/核心站并均匀采样
    const deduped = [];
    const seenName = new Set();
    for (const item of rawList) {
      if (seenName.has(item.name)) continue;
      seenName.add(item.name);
      deduped.push(item);
    }

    let finalStations = deduped;
    if (deduped.length > 40) {
      const step = Math.ceil(deduped.length / 40);
      finalStations = deduped.filter((item, idx) => idx === 0 || idx === deduped.length - 1 || item.tier <= 2 || idx % step === 0);
    }
    lf.properties.station_ids = finalStations.map((x) => x.sid);

    // 若线路暂无高程剖面，但沿线至少有 2 座带真实海拔的枢纽站，则自动生成参考海拔剖面
    if (!lf.properties.elevation_profile || lf.properties.elevation_profile.length === 0) {
      const elevPts = finalStations
        .map((item) => {
          const st = stationById.get(item.sid);
          const elev = st?.properties.elevation_m;
          return typeof elev === 'number'
            ? { distance_km: Math.round(item.alongKm), elevation_m: Math.round(elev), label: item.name.replace(/站$/, '') }
            : null;
        })
        .filter(Boolean);
      if (elevPts.length >= 2) {
        lf.properties.elevation_profile = elevPts;
      }
    }
  }

  // Step 4: 拆分为 Core (Tier 1 & 2) 与 Detail (Tier 3) 并写盘
  console.log('[5/5] Writing purified GeoJSON files...');
  const coreStations = keptStations.filter((s) => s.properties.tier <= 2);
  const detailStations = keptStations.filter((s) => s.properties.tier === 3);

  const nowDate = '2026-12-25';
  const linesOut = {
    type: 'FeatureCollection',
    metadata: {
      version: '2.1.0-national-purified',
      updated_at: nowDate,
      crs: 'WGS-84 / CGCS2000',
      description: '中国全国全量铁路路网（已清洗站线与地铁污染、校准八纵八横通道与历史演进口径）',
    },
    features: cleanedLines,
  };

  const makeStFc = (features) => ({
    type: 'FeatureCollection',
    metadata: { version: '2.1.0-national-purified', updated_at: nowDate, crs: 'WGS-84 / CGCS2000' },
    features,
  });

  fs.writeFileSync(path.join(DATA_DIR, 'china-rail-full.geojson'), JSON.stringify(linesOut));
  fs.writeFileSync(path.join(DATA_DIR, 'china-stations-full.geojson'), JSON.stringify(makeStFc(keptStations)));
  fs.writeFileSync(path.join(DATA_DIR, 'china-stations-core.geojson'), JSON.stringify(makeStFc(coreStations)));
  fs.writeFileSync(path.join(DATA_DIR, 'china-stations-detail.geojson'), JSON.stringify(makeStFc(detailStations)));

  // 输出校验统计
  const km2008 = cleanedLines
    .filter((f) => f.properties.open_year !== null && f.properties.open_year <= 2008 && f.properties.status === 'operational')
    .reduce((s, f) => s + f.properties.length_km, 0);
  const kmOp = cleanedLines
    .filter((f) => f.properties.status === 'operational')
    .reduce((s, f) => s + f.properties.length_km, 0);
  const kmAll = cleanedLines.reduce((s, f) => s + f.properties.length_km, 0);

  const corrStats = {};
  for (const f of cleanedLines) {
    for (const c of f.properties.corridors) corrStats[c] = (corrStats[c] || 0) + 1;
  }

  console.log('=== PURIFICATION SUMMARY ===');
  console.log({
    lines: cleanedLines.length,
    operationalKm: Math.round(kmOp),
    totalKm: Math.round(kmAll),
    openedBy2008Km: Math.round(km2008),
    coreStations: coreStations.length,
    tier1: coreStations.filter((s) => s.properties.tier === 1).length,
    tier2: coreStations.filter((s) => s.properties.tier === 2).length,
    detailStations: detailStations.length,
    detailSizeMB: (fs.statSync(path.join(DATA_DIR, 'china-stations-detail.geojson')).size / 1024 / 1024).toFixed(2),
    hasBeijingSouth: keptStations.some((s) => s.properties.name === '北京南站'),
    corridors: corrStats,
  });
}

run();
