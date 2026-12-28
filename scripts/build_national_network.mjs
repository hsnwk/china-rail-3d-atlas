#!/usr/bin/env node
/**
 * Build Full National China Railway Network GeoJSON (100-400 km/h, Passenger + Mixed + Freight)
 * Input:  OSM HDX China railways.geojson (326 MB, 415k ways + 17k stations)
 * Output:
 *   - public/data/china-rail-full.geojson
 *   - public/data/china-stations-full.geojson
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const RAW_FILE =
  process.argv[2] ||
  'C:\\Users\\86588\\.gemini\\antigravity\\brain\\dd1f5e1b-019f-4812-88bb-dc26b679b0e4\\scratch\\osm_rail_cache\\railways.geojson';

const OUT_DIR = path.resolve(
  'C:\\Users\\86588\\.gemini\\antigravity\\scratch\\china-hsr-atlas\\public\\data'
);

// Province EN -> ZH map for HOTOSM adm1_name
const PROV_ZH = {
  'Beijing Municipality': '北京市',
  'Tianjin Municipality': '天津市',
  'Shanghai Municipality': '上海市',
  'Chongqing Municipality': '重庆市',
  'Hebei Province': '河北省',
  'Shanxi Province': '山西省',
  'Inner Mongolia Autonomous Region': '内蒙古自治区',
  'Liaoning Province': '辽宁省',
  'Jilin Province': '吉林省',
  'Heilongjiang Province': '黑龙江省',
  'Jiangsu Province': '江苏省',
  'Zhejiang Province': '浙江省',
  'Anhui Province': '安徽省',
  'Fujian Province': '福建省',
  'Jiangxi Province': '江西省',
  'Shandong Province': '山东省',
  'Henan Province': '河南省',
  'Hubei Province': '湖北省',
  'Hunan Province': '湖南省',
  'Guangdong Province': '广东省',
  'Guangxi Zhuang Autonomous Region': '广西壮族自治区',
  'Hainan Province': '海南省',
  'Sichuan Province': '四川省',
  'Guizhou Province': '贵州省',
  'Yunnan Province': '云南省',
  'Tibet Autonomous Region': '西藏自治区',
  'Shaanxi Province': '陕西省',
  'Gansu Province': '甘肃省',
  'Qinghai Province': '青海省',
  'Ningxia Hui Autonomous Region': '宁夏回族自治区',
  'Xinjiang Uygur Autonomous Region': '新疆维吾尔自治区',
  'Taiwan Province': '台湾省',
  'Hong Kong Special Administrative Region': '香港特别行政区',
  'Macao Special Administrative Region': '澳门特别行政区',
};

// Authoritative reference dictionary for major Chinese passenger HSR, mixed trunks & heavy-haul freight lines
const KNOWN_LINES = [
  // 350 HSR (strict regexes + official_km so mileage matches reality!)
  { re: /^京沪高铁$|^京沪高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京沪通道'], start: 2008, open: 2011, bt: 86.5, km: 1318 },
  { re: /^京广高速|^武广客专|^石武客专|^京石客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京哈—京港澳通道'], start: 2005, open: 2012, bt: 74.0, km: 2298 },
  { re: /^沪昆高速|^杭长客专|^长昆客专|^沪杭高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沪昆通道'], start: 2009, open: 2016, bt: 81.2, km: 2252 },
  { re: /^京哈高速|^哈大高速|^京沈高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['京哈—京港澳通道'], start: 2007, open: 2021, bt: 73.5, km: 1198 },
  { re: /^徐兰高速|^郑西高速|^郑徐高速|^西宝高速|^宝兰高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['陆桥通道'], start: 2005, open: 2017, bt: 76.2, km: 1409 },
  { re: /^京港高速|^商合杭|^合安九|^昌赣|^赣深/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京港（台）通道'], start: 2015, open: 2021, bt: 83.4 },
  { re: /^郑渝高速|^郑万高铁|^郑万高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['呼南通道', '沿江通道'], start: 2015, open: 2022, bt: 76.8, km: 1068 },
  { re: /^渝万城际|^渝万客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2013, open: 2016, bt: 71.0, km: 247 },
  { re: /^合福高速|^京福高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['京港（台）通道'], start: 2010, open: 2015, bt: 85.8, km: 852 },
  { re: /^日兰高速|^鲁南高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['沿海通道'], start: 2017, open: 2024, bt: 82.0, km: 494 },
  { re: /^渝厦高速|^黔张常|^常益长/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['厦渝通道'], start: 2016, open: 2023, bt: 84.5 },
  { re: /^广深港高速/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['京哈—京港澳通道'], start: 2005, open: 2018, bt: 92.0, km: 141 },
  { re: /^成渝高速线$|^成渝高铁$|^成渝客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2010, open: 2015, bt: 66.0, km: 308 },
  { re: /^成自宜|^成宜高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京昆通道'], start: 2019, open: 2023, bt: 64.0, km: 261 },
  { re: /^济郑高速|^郑济高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['陆桥通道'], start: 2016, open: 2023, bt: 89.0, km: 407 },
  { re: /^福厦高速|^福厦客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿海通道'], start: 2017, open: 2023, bt: 84.3, km: 277 },
  { re: /^贵南高速|^贵南客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2016, open: 2023, bt: 90.0, km: 482 },
  { re: /^沈佳高速|^敦白|^牡佳/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['绥满通道'], start: 2016, open: 2021, bt: 62.0 },
  { re: /^京张高速|^京张高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京兰通道'], start: 2016, open: 2019, bt: 66.2, km: 174 },
  { re: /^京包客专/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京兰通道'], start: 2016, open: 2019, bt: 55.0, notes: '京兰通道核心高铁干线（北京北—清河—张家口—乌兰察布—呼和浩特东—包头），其中京张段（174km）按 350km/h 智能化高标运营，张呼及呼包段按 250km/h 运营。' },
  { re: /^济滨高速|^济滨高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿海通道', '京沪通道'], start: 2022, open: 2026, bt: 86.0, km: 145, notes: '新建天津至潍坊高铁济南联络线（济滨高铁），2026年12月26日正式开通运营，设济南东、遥墙机场、济阳、商河、惠民、滨州6站。' },
  { re: /^南珠高速|^南珠高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['广昆通道'], start: 2019, open: 2026, bt: 82.0, notes: '南宁至珠海高速铁路（南珠高铁），南玉段已开通，玉林北至岑溪东段于2026年12月26日开通运营（设计时速350km/h）。' },
  { re: /^衡港高速|^衡港高铁/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京沪通道'], start: 2022, open: 2026, bt: 84.0, km: 224, notes: '衡水至黄骅港高速铁路（衡港高铁），正线全长224公里，设计时速250km/h，已于2026年12月28日正式开通运营。' },
  { re: /^银巴线$|^银巴铁路/, speed: 200, op: 200, svc: 'passenger_hsr', corridors: ['京兰通道'], start: 2022, open: 2026, bt: 38.0, km: 111, notes: '包银高铁银巴支线（银川至巴彦浩特铁路），国内首条时速200公里客运单线铁路，全长111公里，设银川、巴润别立、巴彦浩特3站，已于2026年12月28日正式开通运营。' },
  { re: /^金建高速|^金建高铁/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['沪昆通道'], start: 2020, open: 2026, bt: 78.0, km: 45, notes: '金华至建德高速铁路兰溪东至建德段，设计时速250km/h，已于2026年2月14日开通运营。' },
  { re: /^哈伊高速|^哈伊高铁/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京哈—京港澳通道'], start: 2021, open: 2026, bt: 68.0, km: 300, notes: '我国在建纬度最高、全线所处地区全年温差最大的高寒高铁，设计时速250km/h，已于2026年9月28日开通运营。' },
  { re: /^杭衢高速|^杭衢高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沪昆通道'], start: 2020, open: 2025, bt: 83.0, km: 131, notes: '杭州至衢州高速铁路，设计时速350km/h，已于2025年12月26日开通运营。' },
  { re: /^包西高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2021, open: 2025, bt: 91.0, km: 299, notes: '西安至延安高速铁路（西延高铁 / 包西高速线），陕北革命老区首条350km/h高铁，已于2025年12月26日开通运营。' },
  { re: /^宜兴高速|^宜兴高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2020, open: 2026, bt: 95.0, km: 102, notes: '宜昌至兴山高速铁路，连接沪渝蓉沿江高铁与郑渝高铁，设计时速350km/h，已于2026年9月28日开通运营。' },
  { re: /^西渝高速线$/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['包（银）海通道', '京昆通道'], start: 2021, open: 2026, bt: 94.0, km: 171, notes: '西渝高速铁路西安至安康段（西康高铁），穿越秦岭，设计时速350km/h，已于2026年9月28日开通运营。' },
  { re: /^沪渝蓉高速线/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2021, open: 2025, bt: 84.5, notes: '沪渝蓉沿江高铁武汉至宜昌段（武宜高铁），全长314公里，设计时速350km/h，已于2025年12月26日开通运营。' },
  { re: /^广湛高速|^广湛高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿海通道'], start: 2019, open: 2025, bt: 78.1, km: 401, notes: '广湛高速铁路于2025年12月22日建成通车，2026年1月引入广州站并与广汕、汕汕高铁跨线贯通。' },
  { re: /^包银高速|^包银高铁/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京兰通道'], start: 2018, open: 2025, bt: 54.0, km: 519, notes: '包银高速铁路（包头至银川）于2025年12月23日全线贯通运营，设计时速250km/h；其支线银巴铁路定于2026年12月28日开通运营。' },
  { re: /^淮蚌高速|^淮阜高速|^巢马高速/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿江通道', '京港（台）通道'], start: 2021, open: 2026, bt: 85.0 },
  { re: /^宁杭高速|^杭甬高速|^沪宁城际|^合蚌客专/, speed: 350, op: 300, svc: 'passenger_hsr', corridors: ['沿海通道', '京沪通道'], start: 2008, open: 2013, bt: 85.0 },
  { re: /^渝昆高速|^渝昆高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['京昆通道'], start: 2019, open: 2024, bt: 78.5, km: 192 },
  { re: /^沪宁沿江|^南沿江/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2018, open: 2023, bt: 93.0, km: 279 },

  // 250 HSR
  { re: /^兰新客专|^兰新第二双线/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['陆桥通道'], start: 2009, open: 2014, bt: 22.0, km: 1776 },
  { re: /^西成客专|^西成高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京昆通道'], start: 2012, open: 2017, bt: 82.1, km: 658 },
  { re: /^贵广客专/, speed: 300, op: 300, svc: 'passenger_hsr', corridors: ['兰（西）广通道'], start: 2008, open: 2014, bt: 83.0, km: 857 },
  { re: /^南昆客专|^云桂客专|^云桂高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['广昆通道'], start: 2009, open: 2016, bt: 71.0, km: 710 },
  { re: /^成贵客专|^成贵高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['兰（西）广通道'], start: 2013, open: 2019, bt: 81.5, km: 648 },
  { re: /^大西客专|^大西高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京昆通道'], start: 2009, open: 2014, bt: 64.0, km: 859 },
  { re: /^石太客专|^青太客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['青银通道'], start: 2005, open: 2009, bt: 68.0, km: 225 },
  { re: /^胶济客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['青银通道'], start: 2007, open: 2008, bt: 40.0, km: 364 },
  { re: /^柳南客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2009, open: 2013, bt: 45.0, km: 226 },
  { re: /^弥蒙高速|^弥蒙高铁/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['广昆通道'], start: 2018, open: 2022, bt: 45.0, km: 106 },
  { re: /^银兰高速|^银西高速|^银西客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['京兰通道', '包（银）海通道'], start: 2015, open: 2020, bt: 62.0 },
  { re: /^海南东环/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2007, open: 2010, bt: 52.0, km: 308 },
  { re: /^海南西环/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2013, open: 2015, bt: 48.0, km: 345 },
  { re: /^海南环岛/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2007, open: 2015, bt: 50.0, km: 653 },
  { re: /^南广线$|^南广铁路$|^南广高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['广昆通道'], start: 2008, open: 2014, bt: 63.0, km: 577 },
  { re: /^郑太客专|^郑太高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['呼南通道'], start: 2016, open: 2020, bt: 68.0, km: 432 },
  { re: /^张吉怀高速|^张吉怀高铁/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['包（银）海通道'], start: 2016, open: 2021, bt: 90.7, km: 245 },
  { re: /^杭台高速|^杭绍台/, speed: 350, op: 350, svc: 'passenger_hsr', corridors: ['沿海通道'], start: 2017, open: 2022, bt: 89.0, km: 266 },
  { re: /^武九客专/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2013, open: 2017, bt: 62.0, km: 224 },
  { re: /^绵泸高速/, speed: 250, op: 250, svc: 'passenger_hsr', corridors: ['沿江通道'], start: 2016, open: 2021, bt: 58.0, km: 128 },

  // 200 Rapid / Mixed Fast Rail
  { re: /^沪蓉线$|^汉宜|^宜万|^渝利|^达成|^合武线$|^合宁线$/, speed: 200, op: 200, svc: 'mixed', corridors: ['沿江通道'], start: 2005, open: 2014, bt: 58.0 },
  { re: /^杭深线$/, speed: 250, op: 200, svc: 'mixed', corridors: ['沿海通道'], start: 2005, open: 2013, bt: 65.0, km: 1464 },
  { re: /^甬台温|^温福|^厦深/, speed: 250, op: 200, svc: 'mixed', corridors: ['沿海通道'], start: 2005, open: 2013, bt: 65.0 },
  { re: /^兰渝线$|^兰渝铁路$/, speed: 200, op: 160, svc: 'mixed', corridors: ['兰（西）广通道'], start: 2008, open: 2017, bt: 72.0, km: 886 },
  { re: /^渝贵线$|^渝贵铁路$/, speed: 200, op: 200, svc: 'mixed', corridors: ['包（银）海通道'], start: 2013, open: 2018, bt: 75.4, km: 347 },
  { re: /^成昆复线|^峨广线|^成昆新线/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 2013, open: 2022, bt: 76.0, km: 860 },
  { re: /^拉林线|^川藏铁路拉林/, speed: 160, op: 160, svc: 'mixed', corridors: ['川藏战略通道'], start: 2014, open: 2021, bt: 74.6, km: 435 },
  { re: /^川青线|^成兰/, speed: 200, op: 200, svc: 'mixed', corridors: ['兰（西）广通道'], start: 2011, open: 2024, bt: 85.0 },
  { re: /^广深线$/, speed: 200, op: 200, svc: 'mixed', corridors: ['京哈—京港澳通道'], start: 1991, open: 1994, bt: 35.0, km: 147 },
  { re: /^胶济线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1899, open: 1904, bt: 15.0, km: 384 },
  { re: /^湘桂线$|^衡柳/, speed: 200, op: 200, svc: 'mixed', corridors: ['普速干线网'], start: 2009, open: 2013, bt: 48.0 },

  // 160 & 120 Classic Conventional Mixed Trunks
  { re: /^成渝线$|^成渝铁路$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1950, open: 1952, bt: 15.0, km: 505, notes: '新中国成立后自主建成的第一条铁路干线（1952 年 7 月 1 日全线通车），经资阳、内江、隆昌、荣昌、永川、江津抵重庆，为国家 I 级单线电气化普速客货线。' },
  { re: /^京沪线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1908, open: 1968, bt: 18.0, km: 1451 },
  { re: /^京广线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1897, open: 1957, bt: 21.0, km: 2284 },
  { re: /^京九线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1993, open: 1996, bt: 24.0, km: 2397 },
  { re: /^陇海线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1905, open: 1953, bt: 26.0, km: 1759 },
  { re: /^沪昆线$|^浙赣|^湘黔|^贵昆/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1930, open: 1972, bt: 32.0, km: 2690 },
  { re: /^兰新线$/, speed: 160, op: 140, svc: 'mixed', corridors: ['普速干线网'], start: 1952, open: 1962, bt: 12.0, km: 2423 },
  { re: /^京哈线$|^京秦|^秦沈/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 1903, open: 1950, bt: 16.0, km: 1249 },
  { re: /^包西线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['重载货运与煤运通道', '普速干线网'], start: 2007, open: 2010, bt: 45.0, km: 801 },
  { re: /^宁西线$/, speed: 160, op: 160, svc: 'mixed', corridors: ['普速干线网'], start: 2000, open: 2004, bt: 38.0, km: 1086 },
  { re: /^太中线$|^太中银/, speed: 160, op: 160, svc: 'mixed', corridors: ['青银通道', '普速干线网'], start: 2006, open: 2011, bt: 46.0, km: 944 },
  { re: /^焦柳线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1969, open: 1978, bt: 34.0, km: 1639 },
  { re: /^襄渝线$/, speed: 160, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1968, open: 1979, bt: 45.0, km: 895 },
  { re: /^包兰线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1954, open: 1958, bt: 18.0, km: 990 },
  { re: /^青藏线$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1958, open: 2006, bt: 19.0, km: 1956 },
  { re: /^南疆线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1974, open: 1999, bt: 15.0, km: 1446 },
  { re: /^格库线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 2014, open: 2020, bt: 18.0, km: 1206 },
  { re: /^和若线$|^若和线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 2018, open: 2022, bt: 12.0, km: 825 },
  { re: /^宝成线$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1952, open: 1956, bt: 42.0, km: 669 },
  { re: /^成昆线$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1958, open: 1970, bt: 42.0, km: 1096 },
  { re: /^川黔线$|^内昆线$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1956, open: 1965, bt: 40.0 },
  { re: /^滨洲线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1898, open: 1903, bt: 10.0, km: 935 },
  { re: /^滨绥线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1898, open: 1903, bt: 14.0, km: 548 },
  { re: /^平齐线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1917, open: 1926, bt: 10.0, km: 571 },
  { re: /^集通线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1990, open: 1995, bt: 16.0, km: 945 },
  { re: /^沈大线$|^京包线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1901, open: 1950, bt: 12.0 },
  { re: /^渝怀线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 2000, open: 2006, bt: 50.6, km: 625 },
  { re: /^南昆线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: 1990, open: 1997, bt: 44.0, km: 898 },
  { re: /^鹰厦线$/, speed: 120, op: 100, svc: 'mixed', corridors: ['普速干线网'], start: 1954, open: 1957, bt: 36.0, km: 694 },
  { re: /^赣龙线$|^广茂线$/, speed: 120, op: 120, svc: 'mixed', corridors: ['普速干线网'], start: null, open: null, bt: null },

  // 120 & 100 Heavy-Haul Dedicated Freight Corridors
  { re: /^大秦线|^大秦铁路/, speed: 120, op: 100, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 1985, open: 1992, bt: 22.0, km: 653, notes: '世界运量最大的双线电气化重载煤运专线，常态开行 2 万吨级重载列车。' },
  { re: /^浩吉线|^浩吉铁路|^蒙华/, speed: 120, op: 120, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 2015, open: 2019, bt: 42.8, km: 1814, notes: '世界一次性建成里程最长的重载煤运铁路（全长 1,813.5 公里），纵贯蒙陕晋豫鄂湘赣七省。' },
  { re: /^瓦日线|^瓦日铁路|^晋中南/, speed: 120, op: 120, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 2010, open: 2014, bt: 47.0, km: 1269, notes: '中国首条按 30 吨轴重标准建成的重载货运铁路，横贯晋豫鲁直通日照港。' },
  { re: /^朔黄线|^朔黄铁路/, speed: 120, op: 100, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 1997, open: 2000, bt: 28.0, km: 594, notes: '国家能源集团西煤东运第二大重载干线，直通河北黄骅港。' },
  { re: /^唐包线|^张唐|^呼准鄂/, speed: 120, op: 120, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 2010, open: 2015, bt: 41.0, notes: '继大秦、朔黄之后的第三条能源重载出海大通道，连接蒙西与曹妃甸港。' },
  { re: /^神朔线|^包神线|^准池|^新朔|^甘泉|^黄万|^迁曹|^邯黄|^靖神|^红淖|^临哈|^将淖/, speed: 120, op: 100, svc: 'freight', corridors: ['重载货运与煤运通道'], start: 2000, open: 2015, bt: 18.0 },
  { re: /^金温货线|^北仑|^南沙港|^疏港|^矿线|^煤线|^货线|^专用线/, speed: 100, op: 80, svc: 'freight', corridors: ['重载货运与煤运通道'], start: null, open: null, bt: null },
];

function haversineKm(a, b) {
  const R = 6371.0088;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function rdpSimplify(pts, eps) {
  if (pts.length <= 2) return pts;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const denom = Math.hypot(dx, dy);

  let maxD = -1;
  let maxI = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d =
      denom === 0
        ? Math.hypot(p[0] - a[0], p[1] - a[1])
        : Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / denom;
    if (d > maxD) {
      maxD = d;
      maxI = i;
    }
  }
  if (maxD > eps) {
    const l = rdpSimplify(pts.slice(0, maxI + 1), eps);
    const r = rdpSimplify(pts.slice(maxI), eps);
    return l.slice(0, -1).concat(r);
  }
  return [a, b];
}

function normalizeName(raw) {
  if (!raw) return '';
  let s = raw.trim();
  s = s.replace(/[（(][^）)]*[）)]/g, '').trim();
  s = s
    .replace(
      /(上行正线|下行正线|上行线|下行线|上行|下行|左线|右线|一线|二线|三线|四线|正线|复线)$/g,
      ''
    )
    .trim();
  // Unify known OSM alias duplicates & universal suffix variants
  if (s === '京沪') s = '京沪线';
  if (s === '京沪高速线' || s === '京沪高速铁路') s = '京沪高铁';
  if (s === '若和线') s = '和若线';
  if (/城际铁路$/.test(s)) s = s.replace(/城际铁路$/, '城际线');
  if (s !== '京沪高铁' && /(高铁|高速铁路)$/.test(s)) s = s.replace(/(高铁|高速铁路)$/, '高速线');
  if (s.length <= 1) return raw.trim();
  return s;
}

function slugifyId(name, idx) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return `cn-${idx.toString(36)}-${hash.toString(36)}`;
}

function classifyLine(name, enName, routeKm) {
  // Freight-first guard: never let freight tracks like 云桂货车线 match passenger HSR rules!
  if (/(货车线|货线|货运线|货运铁路|煤线|矿线|疏港|专用线)/.test(name)) {
    const spd = routeKm >= 90 ? 120 : 100;
    return {
      design_speed: spd,
      operating_speed: spd === 120 ? 100 : 80,
      service_type: 'freight',
      corridors: ['重载货运与煤运通道'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      official_km: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（货运/疏港/矿区专线）。',
    };
  }

  const isLiaisonOrSpur = /(联络线|疏解线|动车走行线|走行线|支线|外绕线|环线)$/.test(name);

  if (!isLiaisonOrSpur) {
    for (const rule of KNOWN_LINES) {
      if (rule.re.test(name)) {
        const normalizedSpeed = rule.speed === 300 ? 350 : rule.speed;
        // Only apply official_km when measured geometry matches order of magnitude on BOTH lower & upper bounds!
        const validOfficialKm =
          rule.km && routeKm >= rule.km * 0.6 && routeKm <= rule.km * 1.45 ? rule.km : null;
        return {
          design_speed: normalizedSpeed,
          operating_speed: rule.op,
          service_type: rule.svc,
          corridors: rule.corridors,
          start_year: rule.start ?? null,
          open_year: rule.open ?? null,
          bridge_tunnel_ratio: rule.bt ?? null,
          official_km: validOfficialKm,
          notes: rule.notes || `源自 OpenStreetMap 中国全量真实铁路矢量提取，已归类至「${rule.corridors.join(' / ')}」。`,
        };
      }
    }
  }

  const combined = `${name} ${enName || ''}`;

  // 1. High-speed / Intercity passenger lines (NO fabricated years when unverified!)
  if (/高铁|高速线|高速铁路|High-Speed|High-speed|HSR/i.test(combined) && !/货/.test(name)) {
    const spd = /250|客专|城际/.test(name) ? 250 : 350;
    return {
      design_speed: spd,
      operating_speed: spd === 350 ? 300 : 250,
      service_type: 'passenger_hsr',
      corridors: ['高速客运网'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（高速客运专线，具体年份与桥隧比待补录）。',
    };
  }
  if (/客专线|客运专线|PDL/i.test(combined) && !/货/.test(name)) {
    return {
      design_speed: 250,
      operating_speed: 250,
      service_type: 'passenger_hsr',
      corridors: ['高速客运网'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（客运专线，具体年份待补录）。',
    };
  }
  if (/城际|市域|Intercity/i.test(combined)) {
    return {
      design_speed: 200,
      operating_speed: 200,
      service_type: 'passenger_hsr',
      corridors: ['城际与都市圈铁路'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（城际/市域客运铁路）。',
    };
  }

  // 2. Freight & industrial / coal / port railways
  if (
    /货线|货运|煤|矿|疏港|港线|电厂|钢厂|专用|油田|林区|工业|Freight/i.test(combined)
  ) {
    const spd = routeKm >= 90 ? 120 : 100;
    return {
      design_speed: spd,
      operating_speed: spd === 120 ? 100 : 80,
      service_type: 'freight',
      corridors: ['重载货运与煤运通道'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（货运/疏港/矿区专线）。',
    };
  }

  // 3. Conventional mixed passenger + freight lines (conservatively 120 km/h unless verified 160 trunk!)
  if (routeKm >= 70) {
    return {
      design_speed: 120,
      operating_speed: 120,
      service_type: 'mixed',
      corridors: ['普速干线网'],
      start_year: null,
      open_year: null,
      bridge_tunnel_ratio: null,
      notes: '源自 OpenStreetMap 中国全量铁路矢量提取（国铁普速客货共线铁路）。',
    };
  }
  return {
    design_speed: 100,
    operating_speed: 80,
    service_type: 'mixed',
    corridors: ['普速支线与联络网'],
    start_year: null,
    open_year: null,
    bridge_tunnel_ratio: null,
    notes: '源自 OpenStreetMap 中国全量铁路矢量提取（地方支线/客货联络线）。',
  };
}

/**
 * Chain nearby polyline segments into longer continuous paths (within maxGapDeg),
 * rejecting hairpin reversals AND any merge that folds back onto an earlier parallel section of the same chain.
 */
function mergeConnectedWays(ways, maxGapDeg = 0.018) {
  if (ways.length <= 1) return ways;
  const remaining = ways.map((w) => w.slice());
  const chains = [];

  const dirVec = (a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    return len > 1e-9 ? [dx / len, dy / len] : null;
  };
  const notHairpin = (v1, v2) => {
    if (!v1 || !v2) return true;
    return v1[0] * v2[0] + v1[1] * v2[1] >= -0.2;
  };
  // Reject merging nxt onto chain if nxt's far end or midpoint runs back within ~500m of an earlier point of chain
  const wouldFoldBack = (chain, nxt, atTail) => {
    if (chain.length < 4) return false;
    const probePts = [nxt[Math.floor(nxt.length / 2)], atTail ? nxt[nxt.length - 1] : nxt[0]];
    // Check against earlier vertices at least 3 indices away from the join point
    const startIdx = atTail ? 0 : 3;
    const endIdx = atTail ? chain.length - 3 : chain.length;
    const step = Math.max(1, Math.floor((endIdx - startIdx) / 40));
    for (const p of probePts) {
      for (let k = startIdx; k < endIdx; k += step) {
        const c = chain[k];
        if (Math.abs(p[0] - c[0]) < 0.005 && Math.abs(p[1] - c[1]) < 0.005) {
          return true;
        }
      }
    }
    return false;
  };

  while (remaining.length > 0) {
    let chain = remaining.pop();
    let merged = true;
    while (merged) {
      merged = false;
      const head = chain[0];
      const headNext = chain[1];
      const tailPrev = chain[chain.length - 2];
      const tail = chain[chain.length - 1];
      const tailDir = dirVec(tailPrev, tail);
      const headInDir = dirVec(headNext, head);

      let bestIdx = -1;
      let bestDist = maxGapDeg;
      let bestMode = '';

      for (let i = 0; i < remaining.length; i++) {
        const w = remaining[i];
        const wHead = w[0];
        const wHeadNext = w[1];
        const wTailPrev = w[w.length - 2];
        const wTail = w[w.length - 1];

        const d1 = Math.hypot(tail[0] - wHead[0], tail[1] - wHead[1]);
        if (d1 < bestDist && notHairpin(tailDir, dirVec(wHead, wHeadNext)) && !wouldFoldBack(chain, w, true)) {
          bestDist = d1;
          bestIdx = i;
          bestMode = 'append';
        }
        const d2 = Math.hypot(tail[0] - wTail[0], tail[1] - wTail[1]);
        if (d2 < bestDist && notHairpin(tailDir, dirVec(wTail, wTailPrev))) {
          const rev = w.slice().reverse();
          if (!wouldFoldBack(chain, rev, true)) {
            bestDist = d2;
            bestIdx = i;
            bestMode = 'append_rev';
          }
        }
        const d3 = Math.hypot(head[0] - wTail[0], head[1] - wTail[1]);
        if (d3 < bestDist && notHairpin(headInDir, dirVec(wTail, wTailPrev)) && !wouldFoldBack(chain, w, false)) {
          bestDist = d3;
          bestIdx = i;
          bestMode = 'prepend';
        }
        const d4 = Math.hypot(head[0] - wHead[0], head[1] - wHead[1]);
        if (d4 < bestDist && notHairpin(headInDir, dirVec(wHead, wHeadNext))) {
          const rev = w.slice().reverse();
          if (!wouldFoldBack(chain, rev, false)) {
            bestDist = d4;
            bestIdx = i;
            bestMode = 'prepend_rev';
          }
        }
      }

      if (bestIdx !== -1) {
        const nxt = remaining.splice(bestIdx, 1)[0];
        if (bestMode === 'append') chain = chain.concat(nxt.slice(1));
        else if (bestMode === 'append_rev') chain = chain.concat(nxt.reverse().slice(1));
        else if (bestMode === 'prepend') chain = nxt.slice(0, -1).concat(chain);
        else chain = nxt.reverse().slice(0, -1).concat(chain);
        merged = true;
      }
    }
    chains.push(chain);
  }
  return chains;
}

// Curated Under-Construction & Planned National Major Projects (HSR + Mixed + Freight, 120-400 km/h)
function smooth3D(anchors, sub = 4) {
  if (anchors.length <= 2) return anchors;
  const out = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const p0 = anchors[Math.max(0, i - 1)];
    const p1 = anchors[i];
    const p2 = anchors[i + 1];
    const p3 = anchors[Math.min(anchors.length - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      const fn = (a, b, c, d) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([
        Number(fn(p0[0], p1[0], p2[0], p3[0]).toFixed(4)),
        Number(fn(p0[1], p1[1], p2[1], p3[1]).toFixed(4)),
        Math.max(0, Math.round(fn(p0[2], p1[2], p2[2], p3[2]))),
      ]);
    }
  }
  out.push(anchors[anchors.length - 1]);
  return out;
}

const CURATED_FUTURE_LINES = [
  {
    line_id: 'chengyu-middle',
    name: '成渝中线高速铁路（400 预留试验段）',
    parent_line_id: 'huyurong-hsr',
    parent_line_name: '沪渝蓉沿江高速铁路',
    corridors: ['沿江通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 400,
    operating_speed: null,
    length_km: 292,
    bridge_tunnel_ratio: 78.2,
    start_year: 2022,
    open_year: 2027,
    anchors: [[104.0736,30.6968,502],[104.585,30.395,472],[105.055,30.225,420],[105.7218,29.7425,378],[106.065,29.785,335],[106.345,29.685,315],[106.5498,29.6095,252]],
    explicit_station_ids: ['st-chengdu', 'st-dazu-shike', 'st-tongliang', 'st-chongqing-science-city', 'st-chongqing-north'],
    notes: '我国建设标准最高的高铁之一，大足石刻至简州区段预留 400km/h 试验与提速条件，将支撑 CR450 实现成渝 50 分钟直达。',
  },
  {
    line_id: 'xiongshang-hsr',
    name: '雄商高速铁路（雄安—商丘）',
    parent_line_id: 'jinggangtai-hsr',
    parent_line_name: '京港（台）通道',
    corridors: ['京港（台）通道'],
    status: 'operational',
    sub_stage: 'operational',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: 350,
    length_km: 552,
    bridge_tunnel_ratio: 93.8,
    start_year: 2022,
    open_year: 2026,
    anchors: [[116.1782,39.0486,12],[115.865,38.185,18],[115.6584,37.6562,23],[115.8819,36.4472,34],[115.5678,35.2226,48],[115.6525,34.4426,52]],
    explicit_station_ids: ['st-xiongan', 'st-hengshui-south', 'st-liaocheng-west', 'st-heze-east', 'st-shangqiu'],
    notes: '京港高铁雄安至商丘段于2026年9月28日正式开通运营，全长552公里，设计时速350km/h，以桥代路占比超93%。',
  },
  {
    line_id: 'yukun-yungui',
    name: '渝昆高铁·云贵段（宜宾—昆明南）',
    parent_line_id: 'yukun-hsr',
    parent_line_name: '渝昆高速铁路',
    corridors: ['京昆通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 507,
    bridge_tunnel_ratio: 87.4,
    start_year: 2021,
    open_year: 2027,
    anchors: [[104.5882,28.7245,308],[104.515,28.145,840],[104.145,27.715,1580],[103.7885,27.3264,1925],[103.325,26.425,2180],[102.8608,24.8658,1918]],
    explicit_station_ids: ['st-yibin', 'st-zhaotong-east', 'st-kunming-south'],
    notes: '350km/h 级罕见大高差爬坡高铁，从川南江谷连续攀升至海拔 2,180m 云贵高原。',
  },
  {
    line_id: 'huyurong-beiyanjiang',
    name: '沪渝蓉沿江高铁·北沿江段（上海—南京—合肥）',
    parent_line_id: 'huyurong-hsr',
    parent_line_name: '沪渝蓉沿江高速铁路',
    corridors: ['沿江通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 554,
    bridge_tunnel_ratio: 89.2,
    start_year: 2022,
    open_year: 2028,
    // Dense geographically accurate waypoints: 上海宝山 -> 崇太隧道 -> 崇明站(城桥) -> 启东西 -> 海门北 -> 南通 -> 如皋西 -> 泰州南 -> 扬州东 -> 仪征北 -> 南京北 -> 滁州 -> 大墅 -> 肥东 -> 合肥南
    anchors: [
      [121.4525, 31.4048, 6],
      [121.325, 31.525, -30],
      [121.398, 31.652, 5],
      [121.565, 31.775, 5],
      [121.412, 31.908, 6],
      [121.185, 31.975, 6],
      [120.8586, 32.0638, 6],
      [120.475, 32.365, 8],
      [119.955, 32.435, 9],
      [119.5146, 32.3924, 9],
      [119.165, 32.305, 16],
      [118.6742, 32.1649, 22],
      [118.305, 32.225, 34],
      [117.925, 32.045, 38],
      [117.465, 31.885, 30],
      [117.2912, 31.7975, 28],
    ],
    explicit_station_ids: ['st-shanghai-baoshan', 'st-nantong', 'st-yangzhou-east', 'st-nanjing-north', 'st-hefei-south'],
    notes: '含全球独头掘进最长高铁水下盾构崇太长江隧道，经崇明岛、启东西、海门北、南通、泰州南、扬州东、南京北抵合肥南。',
  },
  {
    line_id: 'huyurong-hewu',
    name: '沪渝蓉沿江高铁·合武段（合肥—武汉）',
    parent_line_id: 'huyurong-hsr',
    parent_line_name: '沪渝蓉沿江高速铁路',
    corridors: ['沿江通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 360,
    bridge_tunnel_ratio: 84.6,
    start_year: 2024,
    open_year: 2028,
    anchors: [[117.2912,31.7975,28],[116.525,31.765,78],[115.65,31.45,315],[115.0258,31.2248,68],[114.4246,30.6075,29]],
    explicit_station_ids: ['st-hefei-south', 'st-macheng-north', 'st-wuhan'],
    notes: '替代既有 250km/h 合武铁路的 350km/h 高标沿江新干线。',
  },
  {
    line_id: 'chengdawan-hsr',
    name: '成达万高速铁路（成都—达州南—万州北）',
    parent_line_id: 'huyurong-hsr',
    parent_line_name: '沪渝蓉沿江高速铁路',
    corridors: ['沿江通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 477,
    bridge_tunnel_ratio: 75.0,
    start_year: 2022,
    open_year: 2027,
    anchors: [[104.1725,30.3915,445],[104.88,30.52,410],[105.58,30.53,320],[106.11,30.80,310],[107.468,31.125,320],[108.4046,30.8615,295]],
    explicit_station_ids: ['st-chengdu-tianfu', 'st-dazhou-south', 'st-wanzhou-north'],
    notes: '沿江通道北翼干线，由天府站经遂宁、南充北、达州南至万州北接郑渝高铁直通华北与长三角。',
  },
  {
    line_id: 'xiyu-hsr',
    name: '西渝高速铁路·康渝段正线（安康西—达州南—重庆西）',
    parent_line_id: 'xiyu-hsr',
    parent_line_name: '西渝高速铁路',
    corridors: ['包（银）海通道', '京昆通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 478,
    bridge_tunnel_ratio: 91.5,
    start_year: 2022,
    open_year: 2028,
    // 西康段（西安东—安康西）已于2026年9月28日开通，此处保留在建康渝西线正线：安康西 -> 城口 -> 樊哙 -> 宣汉南 -> 达州南 -> 大竹 -> 广安东 -> 合川东 -> 北碚南 -> 重庆西
    anchors: [
      [108.965, 32.735, 295],
      [108.665, 31.948, 790],
      [108.082, 31.498, 445],
      [107.728, 31.322, 365],
      [107.468, 31.125, 320],
      [107.205, 30.728, 465],
      [106.715, 30.452, 310],
      [106.352, 30.005, 245],
      [106.462, 29.772, 285],
      [106.4375, 29.5034, 268],
    ],
    explicit_station_ids: [
      'st-ankang-west',
      'st-chengkou',
      'st-fankuai',
      'st-xuanhan-south',
      'st-dazhou-south',
      'st-dazhu',
      'st-guangan-east',
      'st-hechuan-east',
      'st-beibei-south',
      'st-chongqing-west',
    ],
    notes: '西渝高铁大巴山腹地在建正线（康渝段），北接已开通的西康高铁（安康西），于樊哙站分岔出万州支线（经开州至万州北）。',
  },
  {
    line_id: 'xiyu-wanzhou-branch',
    name: '西渝高速铁路·万州支线（樊哙—开州—万州北）',
    parent_line_id: 'xiyu-hsr',
    parent_line_name: '西渝高速铁路',
    corridors: ['包（银）海通道', '沿江通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 90,
    bridge_tunnel_ratio: 92.4,
    start_year: 2022,
    open_year: 2028,
    anchors: [
      [108.082, 31.498, 445],
      [108.245, 31.325, 580],
      [108.392, 31.148, 218],
      [108.4046, 30.8615, 295],
    ],
    explicit_station_ids: ['st-fankuai', 'st-kaizhou', 'st-wanzhou-north'],
    notes: '西渝高铁东线关键支线，自四川宣汉樊哙站引出，经重庆开州站接入万州北站，衔接渝万高铁与郑渝高铁构成重庆东进北上双通道。',
  },
  {
    line_id: 'xishi-hsr',
    name: '西十高速铁路（西安—十堰）',
    parent_line_id: 'wuxi-hsr',
    parent_line_name: '武西高速铁路',
    corridors: ['陆桥通道', '沿江通道'],
    status: 'operational',
    sub_stage: 'operational',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: 350,
    length_km: 256,
    bridge_tunnel_ratio: 94.9,
    start_year: 2021,
    open_year: 2026,
    anchors: [[108.9388,34.3766,388],[109.42,34.12,720],[109.94,33.86,980],[110.42,33.25,520],[110.78,32.65,245]],
    notes: '西十高速铁路于2026年6月30日正式开通运营，西安东站同步投用，武西高铁全线贯通，西安至武汉最快2小时41分。',
  },
  {
    line_id: 'jinwei-weisu-hsr',
    name: '京沪二通道·津潍及潍宿高铁',
    parent_line_id: 'jinghu2-hsr',
    parent_line_name: '京沪高铁二通道',
    corridors: ['京沪通道', '沿海通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 747,
    bridge_tunnel_ratio: 88.0,
    start_year: 2022,
    open_year: 2028,
    anchors: [[117.68,39.02,5],[117.52,38.15,8],[118.48,37.45,10],[119.12,36.75,28],[118.85,35.65,95],[118.35,35.05,68],[118.35,34.35,32],[118.28,33.96,24]],
    notes: '京沪高铁辅助通道核心北中段，串联环渤海、胶东、鲁南与苏北。',
  },
  {
    line_id: 'tongsujiayong-hsr',
    name: '通苏嘉甬高速铁路（南通—苏州—嘉兴—宁波）',
    parent_line_id: 'tongsujiayong-hsr',
    parent_line_name: '沿海通道长三角段',
    corridors: ['沿海通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 310,
    bridge_tunnel_ratio: 91.2,
    start_year: 2022,
    open_year: 2028,
    anchors: [[120.8586,32.0638,6],[120.6425,31.4216,5],[120.76,30.76,6],[121.15,30.42,10],[121.55,29.87,8]],
    notes: '建设世界最长高速铁路跨海大桥——杭州湾跨海铁路桥（全长 29.2 公里）。',
  },
  {
    line_id: 'yanyu-hsr',
    name: '延榆高速铁路（延安—榆林）',
    parent_line_id: 'yanyu-hsr',
    parent_line_name: '包（银）海通道陕北段',
    corridors: ['包（银）海通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 239,
    bridge_tunnel_ratio: 94.3,
    start_year: 2023,
    open_year: 2028,
    anchors: [[109.49,36.58,958],[109.95,37.18,1080],[110.22,37.52,920],[109.74,38.28,1065]],
    notes: '穿越黄土高原沟壑区的 350km/h 干线，将榆林纳入国家高速铁路网。',
  },
  {
    line_id: 'sichuan-tibet-yalin',
    name: '川藏铁路·雅林段（雅安—林芝）',
    parent_line_id: 'sichuan-tibet',
    parent_line_name: '川藏铁路',
    corridors: ['川藏战略通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'mixed',
    design_speed: 200,
    operating_speed: null,
    length_km: 1011,
    bridge_tunnel_ratio: 95.8,
    start_year: 2020,
    open_year: 2032,
    anchors: [[103.0462,30.0085,622],[101.9625,30.0528,2560],[100.2705,29.9968,4014],[99.105,30.005,2580],[97.1725,31.1422,3250],[96.915,30.485,4320],[95.7685,29.8588,2730],[94.3765,29.5665,2985]],
    explicit_station_ids: ['st-yaan', 'st-kangding', 'st-litang', 'st-changdu', 'st-bomi', 'st-linzhi'],
    notes: '纵贯横断山脉“七起八伏”的客货共线国家战略世纪工程，桥隧比 95.8%。',
  },
  {
    line_id: 'huangbai-mixed',
    name: '黄百铁路（黄桶—百色·西部陆海新通道西线）',
    parent_line_id: 'huangbai-rail',
    parent_line_name: '西部陆海新通道西线',
    corridors: ['重载货运与煤运通道', '普速干线网'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'mixed',
    design_speed: 160,
    operating_speed: null,
    length_km: 315,
    bridge_tunnel_ratio: 81.6,
    start_year: 2023,
    open_year: 2028,
    anchors: [[105.75,26.25,1340],[105.92,25.68,1120],[106.05,24.85,680],[106.28,24.32,420],[106.62,23.90,145]],
    notes: '西部陆海新通道西线标志性 160km/h 客货共线补缺工程，大幅提升西南出海货运能力。',
  },
  {
    line_id: 'luoruo-freight',
    name: '罗布泊至若羌铁路（新疆环塔货运干线）',
    parent_line_id: 'luoruo-rail',
    parent_line_name: '哈罗若铁路通道',
    corridors: ['重载货运与煤运通道'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'freight',
    design_speed: 120,
    operating_speed: null,
    length_km: 298,
    bridge_tunnel_ratio: 8.5,
    start_year: 2023,
    open_year: 2027,
    anchors: [[90.82,40.48,795],[89.95,39.95,810],[89.05,39.42,845],[88.16,39.02,892]],
    notes: '穿越罗布泊无人区、连接哈罗铁路与格库/和若铁路的 120km/h 矿产钾盐货运补网干线。',
  },
  {
    line_id: 'ruimei-mixed',
    name: '瑞梅铁路（瑞金—梅州）',
    parent_line_id: 'ruimei-rail',
    parent_line_name: '瑞梅铁路',
    corridors: ['普速干线网'],
    status: 'under_construction',
    sub_stage: 'under_construction',
    service_type: 'mixed',
    design_speed: 160,
    operating_speed: null,
    length_km: 240,
    bridge_tunnel_ratio: 74.5,
    start_year: 2022,
    open_year: 2027,
    anchors: [[116.03,25.88,215],[115.72,25.35,280],[115.65,24.92,240],[116.12,24.30,98]],
    notes: '赣南原中央苏区至粤东 160km/h 客货共线新干线，结束寻乌、安远等县不通铁路历史。',
  },
  {
    line_id: 'huyurong-yifu',
    name: '沪渝蓉沿江高铁·宜涪段（宜昌—恩施—涪陵—重庆东）',
    parent_line_id: 'huyurong-hsr',
    parent_line_name: '沪渝蓉沿江高速铁路',
    corridors: ['沿江通道'],
    status: 'planned',
    sub_stage: 'preliminary_design',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 471,
    bridge_tunnel_ratio: 94.2,
    start_year: 2025,
    open_year: 2031,
    anchors: [[111.3396,30.8625,138],[110.345,30.185,685],[109.4932,30.2286,465],[108.925,30.265,985],[107.3075,29.7458,256],[106.6632,29.4556,292]],
    explicit_station_ids: ['st-yichang-north', 'st-enshi-south', 'st-fuling-north', 'st-chongqing-east'],
    notes: '沿江 350km/h 高铁地质最复杂区段，桥隧比 94.2%，连通重庆东站。',
  },
  {
    line_id: 'yugui-new-hsr',
    name: '渝贵高速铁路（350 新线）',
    parent_line_id: 'yugui-new-hsr',
    parent_line_name: '渝贵高铁',
    corridors: ['包（银）海通道', '兰（西）广通道'],
    status: 'planned',
    sub_stage: 'feasibility_approved',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 368,
    bridge_tunnel_ratio: 88.6,
    start_year: 2027,
    open_year: 2032,
    anchors: [[106.6632,29.4556,292],[106.655,29.015,410],[106.845,28.425,1185],[106.9896,27.7165,855],[106.7595,26.6788,1128]],
    explicit_station_ids: ['st-chongqing-east', 'st-zunyi', 'st-guiyang-east'],
    notes: '突破既有 200km/h 渝贵线运能瓶颈的 350km/h 新干线，压缩渝贵旅行时间至 1.2 小时。',
  },
  {
    line_id: 'guangqingyong-hsr',
    name: '广清永高速铁路（永州—清远—广州北）',
    parent_line_id: 'guangqingyong-hsr',
    parent_line_name: '广清永高铁',
    corridors: ['呼南通道', '京哈—京港澳通道'],
    status: 'planned',
    sub_stage: 'long_term_plan',
    service_type: 'passenger_hsr',
    design_speed: 350,
    operating_speed: null,
    length_km: 402,
    bridge_tunnel_ratio: 83.5,
    start_year: null,
    open_year: null,
    anchors: [[111.6132,26.4728,124],[111.965,25.645,380],[112.385,24.825,245],[113.1128,23.6815,28],[113.2036,23.3775,18]],
    explicit_station_ids: ['st-yongzhou', 'st-qingyuan', 'st-guangzhou-north'],
    notes: '中长期铁路网规划研究新通道，分流京广武广段饱和运量并补强呼南入粤通道。',
  },
  {
    line_id: 'xinzang-rail-plan',
    name: '新藏铁路（和田—日喀则·中长期战略规划）',
    parent_line_id: 'xinzang-rail',
    parent_line_name: '新藏铁路',
    corridors: ['川藏战略通道', '普速干线网'],
    status: 'planned',
    sub_stage: 'long_term_plan',
    service_type: 'mixed',
    design_speed: 160,
    operating_speed: null,
    length_km: 1980,
    bridge_tunnel_ratio: 48.0,
    start_year: null,
    open_year: null,
    anchors: [[79.92,37.11,1375],[78.45,36.20,3850],[79.45,34.45,4850],[80.11,32.50,4280],[82.45,30.72,4620],[85.65,29.58,4350],[88.88,29.27,3840]],
    explicit_station_ids: ['st-hotan', 'st-shigatse'],
    notes: '世界平均海拔最高的中长期战略客货铁路规划，纵贯昆仑山、喀喇昆仑与冈底斯山脉。',
  },
];

async function run() {
  console.log('[1/4] Streaming 326MB OSM China railways GeoJSON...');
  const rl = readline.createInterface({
    input: fs.createReadStream(RAW_FILE, 'utf8'),
    crlfDelay: Infinity,
  });

  const lineGroups = new Map();
  const unnamedWays = [];
  const rawStations = [];
  let totalWays = 0;

  // Endpoint -> named line label index (~50m bucket) for propagating names onto unnamed bridges/tunnels/stretches!
  const epToLine = new Map();
  const epKey = (pt) => `${Math.round(pt[0] * 1800)}_${Math.round(pt[1] * 1800)}`;

  const addNamedWay = (norm, rawName, en, prov, pts) => {
    let group = lineGroups.get(norm);
    if (!group) {
      group = {
        name: norm,
        en: en || '',
        provinces: new Set(),
        upWays: [],
        downWays: [],
        otherWays: [],
        rawWayCount: 0,
      };
      lineGroups.set(norm, group);
    }
    group.rawWayCount++;
    if (!group.en && en) group.en = en;
    if (prov) group.provinces.add(prov);

    if (/(上行|左线|一线)/.test(rawName)) {
      group.upWays.push(pts);
    } else if (/(下行|右线|二线)/.test(rawName)) {
      group.downWays.push(pts);
    } else {
      group.otherWays.push(pts);
    }
    epToLine.set(epKey(pts[0]), norm);
    epToLine.set(epKey(pts[pts.length - 1]), norm);
  };

  // 0. Load any local Overpass patch_*.json files (fills HDX source holes & polygon-mapped railway stations!)
  const cacheDir = path.dirname(RAW_FILE);
  if (fs.existsSync(cacheDir)) {
    for (const fn of fs.readdirSync(cacheDir)) {
      if (!fn.startsWith('patch_') || !fn.endsWith('.json')) continue;
      try {
        const patchData = JSON.parse(fs.readFileSync(path.join(cacheDir, fn), 'utf8'));
        let patchedWays = 0;
        let patchedStations = 0;
        for (const el of patchData.elements || []) {
          const tags = el.tags || {};
          if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2) {
            const rawName = tags['name:zh'] || tags.name || '';
            const pts = el.geometry.map((g) => [Number(g.lon.toFixed(4)), Number(g.lat.toFixed(4))]);
            const norm = normalizeName(rawName);
            if (norm) {
              if (/地铁|轻轨|有轨电车|磁浮|单轨|Subway|Metro|Tram/i.test(`${norm} ${tags['name:en'] || ''}`)) continue;
              addNamedWay(norm, rawName, tags['name:en'] || '', '', pts);
              patchedWays++;
            } else {
              unnamedWays.push(pts);
            }
          } else if (tags.railway === 'station' && typeof el.lon === 'number' && typeof el.lat === 'number') {
            const nm = (tags['name:zh'] || tags.name || '').trim();
            if (!nm) continue;
            if (/地铁|轻轨|有轨|磁浮|Metro|Subway|MTR|MRT|Line \d/i.test(`${nm} ${tags['name:en'] || ''}`)) continue;
            rawStations.push({
              name: nm.endsWith('站') ? nm : `${nm}站`,
              rawName: nm,
              pinyin: tags['name:en'] || '',
              province: '',
              city: '',
              lng: Number(el.lon.toFixed(4)),
              lat: Number(el.lat.toFixed(4)),
            });
            patchedStations++;
          }
        }
        console.log(`[Patch] Loaded ${patchedWays} named ways, ${patchedStations} stations from ${fn}`);
      } catch (e) {
        console.warn('[Patch] Failed to load', fn, e.message);
      }
    }
  }

  for await (const line of rl) {
    const t = line.trim().replace(/,$/, '');
    if (!t.startsWith('{')) continue;
    let feat;
    try {
      feat = JSON.parse(t);
    } catch {
      continue;
    }
    if (feat.type !== 'Feature' || !feat.geometry) continue;
    const p = feat.properties || {};

    if (feat.geometry.type === 'LineString') {
      totalWays++;
      const coords = feat.geometry.coordinates;
      if (!coords || coords.length < 2) continue;

      const pts = coords.map((c) => [Number(c[0].toFixed(4)), Number(c[1].toFixed(4))]);
      const rawName = p.name_zh || p.name || '';
      const norm = normalizeName(rawName);
      if (!norm) {
        unnamedWays.push(pts);
        continue;
      }

      // Skip urban tram/metro/light rail accidentally included
      if (/地铁|轻轨|有轨电车|磁浮|单轨|Subway|Metro|Tram|Monorail/i.test(`${norm} ${p.name_en || ''}`)) {
        continue;
      }

      addNamedWay(norm, rawName, p.name_en || '', p.adm1_name ? (PROV_ZH[p.adm1_name] || p.adm1_name) : '', pts);
    } else if (feat.geometry.type === 'Point' && p.railway === 'station') {
      const nm = (p.name_zh || p.name || '').trim();
      if (!nm) continue;
      if (/地铁|轻轨|有轨|磁浮|Metro|Subway|MTR|MRT|Line \d/i.test(`${nm} ${p.name_en || ''}`)) {
        continue;
      }
      const c = feat.geometry.coordinates;
      if (!c || c.length < 2) continue;
      rawStations.push({
        name: nm.endsWith('站') ? nm : `${nm}站`,
        rawName: nm,
        pinyin: p.name_latin || p.name_en || '',
        province: PROV_ZH[p.adm1_name] || p.adm1_name || '',
        city: p.adm2_name || '',
        lng: Number(c[0].toFixed(4)),
        lat: Number(c[1].toFixed(4)),
      });
    }
  }

  // Unify all remaining "XX铁路" <-> "XX线" synonym pairs (fixes 29+ split trunks like 成昆/青藏/淮南/新长/包神/阜六/太兴)
  let mergedSynonymCount = 0;
  for (const [norm, group] of [...lineGroups.entries()]) {
    if (!norm.endsWith('铁路')) continue;
    const alt = norm.replace(/铁路$/, '线');
    if (lineGroups.has(alt)) {
      const target = lineGroups.get(alt);
      target.upWays.push(...group.upWays);
      target.downWays.push(...group.downWays);
      target.otherWays.push(...group.otherWays);
      target.rawWayCount += group.rawWayCount;
      for (const pr of group.provinces) target.provinces.add(pr);
      lineGroups.delete(norm);
      mergedSynonymCount++;
    }
  }
  console.log(`[Patch] Merged ${mergedSynonymCount} "XX铁路" -> "XX线" fragmented synonym trunks.`);

  // Smooth-continuation BFS label propagation: walks across unnamed bridges/tunnels (<350m included!)
  // without flooding sharp-angled station yard sidings.
  const adjUnnamed = new Map(); // epKey -> array of unnamed way indices
  for (let i = 0; i < unnamedWays.length; i++) {
    const pts = unnamedWays[i];
    const k1 = epKey(pts[0]);
    const k2 = epKey(pts[pts.length - 1]);
    if (!adjUnnamed.has(k1)) adjUnnamed.set(k1, []);
    adjUnnamed.get(k1).push(i);
    if (k2 !== k1) {
      if (!adjUnnamed.has(k2)) adjUnnamed.set(k2, []);
      adjUnnamed.get(k2).push(i);
    }
  }

  // Record outgoing unit direction vectors at every named endpoint for smooth continuation matching
  const namedEpDirs = new Map(); // epKey -> [{ name, vx, vy }]
  const addEpDir = (key, name, a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return;
    if (!namedEpDirs.has(key)) namedEpDirs.set(key, []);
    namedEpDirs.get(key).push({ name, vx: dx / len, vy: dy / len });
  };
  for (const [norm, g] of lineGroups) {
    for (const pts of [...g.upWays, ...g.downWays, ...g.otherWays]) {
      addEpDir(epKey(pts[0]), norm, pts[1], pts[0]);
      addEpDir(epKey(pts[pts.length - 1]), norm, pts[pts.length - 2], pts[pts.length - 1]);
    }
  }

  const visitedUnnamed = new Uint8Array(unnamedWays.length);
  const queue = [];
  for (const [key, list] of namedEpDirs) {
    if (adjUnnamed.has(key)) {
      for (const item of list) queue.push({ key, name: item.name, vx: item.vx, vy: item.vy });
    }
  }

  let totalHealed = 0;
  let qHead = 0;
  while (qHead < queue.length) {
    const cur = queue[qHead++];
    const neighbors = adjUnnamed.get(cur.key);
    if (!neighbors) continue;

    for (const wi of neighbors) {
      if (visitedUnnamed[wi]) continue;
      const pts = unnamedWays[wi];
      const k1 = epKey(pts[0]);
      const k2 = epKey(pts[pts.length - 1]);
      const fromStart = k1 === cur.key;
      const a = fromStart ? pts[0] : pts[pts.length - 1];
      const b = fromStart ? pts[1] : pts[pts.length - 2];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) continue;
      const nvx = dx / len;
      const nvy = dy / len;
      // Smooth continuation check (<= ~65 deg bend, blocks sharp yard turnouts & reversals!)
      if (cur.vx * nvx + cur.vy * nvy < 0.42) continue;

      visitedUnnamed[wi] = 1;
      lineGroups.get(cur.name).otherWays.push(pts);
      totalHealed++;

      // Continue BFS out the far end of this unnamed way
      const farKey = fromStart ? k2 : k1;
      const farPrev = fromStart ? pts[pts.length - 2] : pts[1];
      const farEnd = fromStart ? pts[pts.length - 1] : pts[0];
      const fdx = farEnd[0] - farPrev[0];
      const fdy = farEnd[1] - farPrev[1];
      const flen = Math.hypot(fdx, fdy);
      if (flen > 1e-9) {
        queue.push({ key: farKey, name: cur.name, vx: fdx / flen, vy: fdy / flen });
      }
    }
  }

  console.log(
    `[2/4] Parsed ${totalWays} ways into ${lineGroups.size} named lines (+${totalHealed} BFS-healed unnamed bridge/mainline ways) and ${rawStations.length} raw stations.`
  );

  // Build spatial grid of all valid operational lines to link stations cleanly
  const lineFeatures = [];
  const gridLineIndex = new Map(); // cell (0.04 deg ≈ 4km) -> Set<line_id>

  const addCoordToGrid = (lng, lat, lineId) => {
    const gx = Math.round(lng * 25);
    const gy = Math.round(lat * 25);
    const key = `${gx}_${gy}`;
    let set = gridLineIndex.get(key);
    if (!set) {
      set = new Set();
      gridLineIndex.set(key, set);
    }
    set.add(lineId);
  };

  // Segment-Level Parallel Clipping: NEVER deletes the non-overlapping unique portion of a parallel chain!
  // Keeps every sub-segment whose midpoint is outside ~450m of already-accepted tracks of the same line.
  function clipParallelChains(chains) {
    if (chains.length <= 1) return chains;
    const withLen = chains.map((c) => {
      let l = 0;
      for (let i = 1; i < c.length; i++) l += haversineKm(c[i - 1], c[i]);
      return { coords: c, km: l };
    });
    withLen.sort((a, b) => b.km - a.km);

    const kept = [];
    const occupied = new Set(); // ~0.0042 deg (~450m) cell grid
    const SCALE = 240;

    const markSegment = (a, b) => {
      const steps = Math.max(1, Math.min(24, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.003)));
      for (let s = 0; s <= steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps;
        const y = a[1] + ((b[1] - a[1]) * s) / steps;
        occupied.add(`${Math.round(x * SCALE)}_${Math.round(y * SCALE)}`);
      }
    };

    const isPtCovered = (x, y) => {
      const gx = Math.round(x * SCALE);
      const gy = Math.round(y * SCALE);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (occupied.has(`${gx + dx}_${gy + dy}`)) return true;
        }
      }
      return false;
    };

    for (const item of withLen) {
      const coords = item.coords;
      if (kept.length === 0) {
        kept.push(coords);
        for (let i = 1; i < coords.length; i++) markSegment(coords[i - 1], coords[i]);
        continue;
      }

      // Extract only the sub-runs of coords NOT already covered by earlier chains
      let run = [];
      for (let i = 1; i < coords.length; i++) {
        const a = coords[i - 1];
        const b = coords[i];
        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const covered = isPtCovered(mx, my) && isPtCovered(a[0], a[1]) && isPtCovered(b[0], b[1]);
        if (!covered) {
          if (run.length === 0) run.push(a);
          run.push(b);
        } else if (run.length >= 2) {
          kept.push(run);
          for (let j = 1; j < run.length; j++) markSegment(run[j - 1], run[j]);
          run = [];
        }
      }
      if (run.length >= 2) {
        kept.push(run);
        for (let j = 1; j < run.length; j++) markSegment(run[j - 1], run[j]);
      }
    }
    // Re-stitch newly clipped unique extensions seamlessly onto adjacent endpoints
    return mergeConnectedWays(kept, 0.008);
  }

  // Split disconnected geographic clusters (> 380km apart) so same-name railways in different provinces
  // (e.g. 新疆准东线 vs 内蒙准东线, 黑龙江塔韩线 vs 内蒙塔韩线) are NEVER merged into one line!
  function splitDistantClusters(chains, maxClusterDistKm = 380) {
    if (chains.length <= 1) return [chains];
    const n = chains.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const union = (a, b) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };
    const samplePts = chains.map((c) => {
      const step = Math.max(1, Math.floor(c.length / 20));
      const pts = [];
      for (let i = 0; i < c.length; i += step) pts.push(c[i]);
      pts.push(c[c.length - 1]);
      return pts;
    });
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let close = false;
        for (const a of samplePts[i]) {
          for (const b of samplePts[j]) {
            if (haversineKm(a, b) <= maxClusterDistKm) {
              close = true;
              break;
            }
          }
          if (close) break;
        }
        if (close) union(i, j);
      }
    }
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(chains[i]);
    }
    return [...groups.values()];
  }

  let idx = 0;
  for (const [, group] of lineGroups) {
    // NEVER blindly drop downWays! Some provinces only tag 下行 while neighboring provinces tag 上行.
    // Let segment-level parallel clipping remove only true parallel overlaps while keeping 100% of unique sections!
    const sourceWays = group.upWays.concat(group.downWays, group.otherWays);

    const exactChains = mergeConnectedWays(sourceWays, 0.0008);
    const yardMerged = mergeConnectedWays(exactChains, 0.0085);
    const rawDeduped = clipParallelChains(yardMerged);
    // Gentle collinear bridge (<= ~2.2km) across underground station halls / short unmapped tunnels
    const bridgedChains = mergeConnectedWays(rawDeduped, 0.02);
    const dedupedChains = bridgedChains
      .map((c) => rdpSimplify(c, 0.00055))
      .filter((c) => c.length >= 2);

    const clusters = splitDistantClusters(dedupedChains, 380);
    for (let ci = 0; ci < clusters.length; ci++) {
      const mergedChains = clusters[ci];
      let routeKm = 0;
      for (const ch of mergedChains) {
        for (let i = 1; i < ch.length; i++) routeKm += haversineKm(ch[i - 1], ch[i]);
      }
      // Filter out tiny isolated yard tracks (< 5 km)
      if (routeKm < 5 || mergedChains.length === 0) continue;

      let displayName = group.name;
      if (clusters.length > 1) {
        const rep = mergedChains[0][0];
        // Differentiate known cross-province homonyms cleanly by region
        if (group.name === '准东线') {
          displayName = rep[0] < 98 ? '准东铁路（新疆）' : '准东铁路（内蒙古）';
        } else if (group.name === '塔韩线') {
          displayName = rep[1] > 46 ? '塔韩线（黑龙江）' : '塔韩线（内蒙古）';
        } else if (group.name === '川藏铁路') {
          displayName = rep[0] < 98 ? '川藏铁路·拉林段' : '川藏铁路·成雅段';
        } else if (group.name === '沪渝蓉高速线') {
          displayName = rep[0] > 110.5 ? '沪渝蓉高速线（武宜段）' : '沪渝蓉高速线（西段）';
        } else {
          displayName = `${group.name}（${ci === 0 ? '东段' : '西段'}）`;
        }
      }

      idx++;
      const lineId = slugifyId(displayName, idx);
      const cls = classifyLine(displayName, group.en, routeKm);
      const provList = [...group.provinces].slice(0, 6);

      for (const ch of mergedChains) {
        for (const pt of ch) addCoordToGrid(pt[0], pt[1], lineId);
      }

      const geometry =
        mergedChains.length === 1
          ? { type: 'LineString', coordinates: mergedChains[0] }
          : { type: 'MultiLineString', coordinates: mergedChains };

      lineFeatures.push({
        type: 'Feature',
        id: lineId,
        properties: {
          line_id: lineId,
          name: displayName,
          parent_line_id: lineId,
          parent_line_name: displayName,
          corridors: cls.corridors,
          status: 'operational',
          sub_stage: 'operational',
          service_type: cls.service_type,
          design_speed: cls.design_speed,
          operating_speed: cls.operating_speed,
          length_km: cls.official_km ?? Math.round(routeKm),
          bridge_tunnel_ratio: cls.bridge_tunnel_ratio,
          start_year: cls.start_year,
          open_year: cls.open_year,
          provinces: provList,
          station_ids: [],
          elevation_profile: [],
          notes: cls.notes,
          sources: [{ title: 'OpenStreetMap / HDX HOTOSM China Railways', url: 'https://data.humdata.org/dataset/hotosm_chn_railways' }],
        },
        geometry,
      });
    }
  }

  // Add curated under-construction & planned major national lines
  for (const cf of CURATED_FUTURE_LINES) {
    const coords = smooth3D(cf.anchors, 10);
    const profile = [];
    let cum = 0;
    for (let i = 0; i < cf.anchors.length; i++) {
      if (i > 0) cum += haversineKm(cf.anchors[i - 1], cf.anchors[i]);
      profile.push({ distance_km: Math.round(cum), elevation_m: cf.anchors[i][2] });
    }
    for (const pt of coords) addCoordToGrid(pt[0], pt[1], cf.line_id);

    lineFeatures.push({
      type: 'Feature',
      id: cf.line_id,
      properties: {
        line_id: cf.line_id,
        name: cf.name,
        parent_line_id: cf.parent_line_id,
        parent_line_name: cf.parent_line_name,
        corridors: cf.corridors,
        status: cf.status,
        sub_stage: cf.sub_stage,
        service_type: cf.service_type,
        design_speed: cf.design_speed,
        operating_speed: cf.operating_speed,
        length_km: cf.length_km,
        bridge_tunnel_ratio: cf.bridge_tunnel_ratio,
        start_year: cf.start_year,
        open_year: cf.open_year,
        station_ids: cf.explicit_station_ids ? [...cf.explicit_station_ids] : [],
        explicit_station_ids: cf.explicit_station_ids ? [...cf.explicit_station_ids] : undefined,
        elevation_profile: profile,
        notes: cf.notes,
        sources: [{ title: '国铁集团 / 国家发改委公开工程批复资料', url: 'https://www.ndrc.gov.cn/' }],
      },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  const lineById = new Map(lineFeatures.map((f) => [f.properties.line_id, f]));

  console.log(`[3/4] Matching & deduplicating national railway stations against ${lineFeatures.length} lines...`);
  // Deduplicate stations by name + ~2km cell and keep those near actual railway lines
  const seenStationKey = new Set();
  const MAJOR_HUB_NAMES = new Set([
    '北京南站','北京西站','北京丰台站','北京站','北京北站','清河站','北京朝阳站','雄安站','大兴机场站','天津站','天津西站','滨海站','石家庄站',
    '太原南站','呼和浩特东站','沈阳北站','长春西站','哈尔滨西站','上海虹桥站','上海站','上海南站','上海松江站','南京南站','杭州东站','杭州西站',
    '合肥南站','福州站','厦门北站','南昌西站','南昌东站','济南西站','济南东站','青岛北站','郑州东站','武汉站','汉口站','长沙南站',
    '广州南站','广州白云站','广州站','深圳北站','福田站','南宁东站','海口东站','重庆北站','重庆西站','重庆东站','成都东站','贵阳北站',
    '贵阳东站','昆明南站','拉萨站','林芝站','西安北站','西安东站','兰州西站','西宁站','银川站','乌鲁木齐站','徐州东站','襄阳东站',
    '大同站','秦皇岛站','怀化南站','株洲站','柳州站','宜宾站','万州北站','广元站','宝鸡站','商丘站','菏泽东站'
  ]);

  const CURATED_HUB_META = {
    '北京南站': { platforms: 13, tracks: 24, elev: 44, metro: ['北京地铁4号线', '北京地铁14号线'], hub_role: '首都南向高铁核心门户，京沪与京津城际主始发站' },
    '北京丰台站': { platforms: 17, tracks: 32, elev: 48, metro: ['北京地铁10号线', '北京地铁16号线'], hub_role: '亚洲最大双层车场综合枢纽，普速与高速交汇节点' },
    '北京西站': { platforms: 10, tracks: 20, elev: 50, metro: ['北京地铁7号线', '北京地铁9号线'], hub_role: '首都西向与南向普速及京广高铁核心总枢纽' },
    '上海虹桥站': { platforms: 16, tracks: 30, elev: 5, metro: ['上海地铁2号线', '上海地铁10号线', '上海地铁17号线'], hub_role: '长三角特等空铁联运总枢纽，京沪、沪昆、沪宁高铁总汇' },
    '重庆北站': { platforms: 14, tracks: 29, elev: 252, metro: ['重庆轨道交通3号线', '4号线', '10号线', '环线'], hub_role: '重庆“米”字形高铁主客站，郑渝、成渝中线（400预留）与渝怀交汇' },
    '重庆西站': { platforms: 15, tracks: 31, elev: 268, metro: ['重庆轨道交通5号线', '环线'], hub_role: '西南特等高铁枢纽，渝昆、渝贵、兰渝与成渝通道总门户' },
    '重庆东站': { platforms: 15, tracks: 29, elev: 292, metro: ['重庆轨道交通6号线东延', '24号线（在建）', '27号线（在建）'], hub_role: '西部最大新建高铁综合枢纽，沿江宜涪、渝厦与渝贵新线总汇' },
    '成都东站': { platforms: 14, tracks: 26, elev: 496, metro: ['成都地铁2号线', '成都地铁7号线'], hub_role: '西南特大型高铁核心枢纽，西成、成渝、成贵、成宜及沿江枢纽' },
    '郑州东站': { platforms: 16, tracks: 32, elev: 96, metro: ['郑州地铁1号线', '5号线', '8号线'], hub_role: '国家“米”字形高铁心脏枢纽，京广、徐兰、郑渝与济郑总汇' },
    '武汉站': { platforms: 11, tracks: 20, elev: 29, metro: ['武汉地铁4号线', '5号线', '19号线'], hub_role: '华中九省通衢高铁主站，京广高铁与沿江通道核心交汇' },
    '西安北站': { platforms: 18, tracks: 34, elev: 388, metro: ['西安地铁2号线', '4号线', '14号线'], hub_role: '西北第一大高铁枢纽，陆桥与京昆通道总汇' },
    '南京南站': { platforms: 15, tracks: 28, elev: 19, metro: ['南京地铁1号线', '3号线', 'S1号线', 'S3号线'], hub_role: '华东特大型高铁枢纽，京沪、沪汉蓉与宁杭多向汇聚' },
    '广州南站': { platforms: 15, tracks: 28, elev: 15, metro: ['广州地铁2号线', '7号线', '22号线', '佛山地铁2号线'], hub_role: '粤港澳大湾区特等高铁枢纽，京广、广深港、贵广、南广交汇' },
    '昆明南站': { platforms: 16, tracks: 30, elev: 1918, metro: ['昆明地铁1号线支线', '4号线'], hub_role: '西南面向南亚东南亚辐射中心枢纽，沪昆、云桂与在建渝昆交汇' },
    '拉萨站': { platforms: 7, tracks: 10, elev: 3641, metro: ['拉萨公交综合枢纽'], hub_role: '雪域高原铁路总枢纽，青藏、拉日与川藏拉林段汇合点' },
    '大同站': { platforms: 5, tracks: 14, elev: 1068, metro: ['大同城市枢纽接驳'], hub_role: '晋北煤运与客运核心枢纽，大秦重载铁路西端战略起点' },
    '秦皇岛站': { platforms: 6, tracks: 14, elev: 12, metro: ['港口疏运与城市公交'], hub_role: '华北通往东北咽喉及大秦重载煤运铁路东端出海门户' },
  };

  const stationFeatures = [];
  let stIdx = 0;

  for (const st of rawStations) {
    const dedupKey = `${st.name}_${Math.round(st.lng * 40)}_${Math.round(st.lat * 40)}`;
    if (seenStationKey.has(dedupKey)) continue;

    // Look up nearby lines in 3x3 neighborhood (~4km radius)
    const gx = Math.round(st.lng * 25);
    const gy = Math.round(st.lat * 25);
    const nearbyLineIds = new Set();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const set = gridLineIndex.get(`${gx + dx}_${gy + dy}`);
        if (set) {
          for (const lid of set) nearbyLineIds.add(lid);
        }
      }
    }

    if (nearbyLineIds.size === 0 && !MAJOR_HUB_NAMES.has(st.name)) continue;
    seenStationKey.add(dedupKey);

    stIdx++;
    const sid = `st-cn-${stIdx.toString(36)}`;
    const lineCount = nearbyLineIds.size;
    let tier = 3;
    if (MAJOR_HUB_NAMES.has(st.name)) tier = 1;
    else if (lineCount >= 4 || (lineCount >= 2 && /东站|西站|南站|北站/.test(st.name))) tier = 2;

    for (const lid of nearbyLineIds) {
      const lf = lineById.get(lid);
      if (lf && lf.properties.station_ids.length < 48) {
        lf.properties.station_ids.push(sid);
      }
    }

    const svcTypes = new Set(
      [...nearbyLineIds].map((lid) => lineById.get(lid)?.properties.service_type).filter(Boolean)
    );
    const curated = CURATED_HUB_META[st.name];
    const roleDesc =
      curated?.hub_role ||
      (svcTypes.has('passenger_hsr') && svcTypes.has('freight')
        ? '高速客运与普速/货运综合铁路枢纽节点'
        : svcTypes.has('freight') && !svcTypes.has('passenger_hsr')
          ? '国铁货运/重载编组与沿线作业站'
          : svcTypes.has('passenger_hsr')
            ? '高速铁路客运枢纽/沿线客站'
            : '国铁客货共线铁路沿线站');

    stationFeatures.push({
      type: 'Feature',
      id: sid,
      properties: {
        station_id: sid,
        name: st.name,
        pinyin: st.pinyin,
        province: st.province || '中国',
        city: st.city || st.province || '',
        tier,
        platforms: curated?.platforms ?? (tier === 1 ? 12 : tier === 2 ? 5 : 2),
        tracks: curated?.tracks ?? (tier === 1 ? 24 : tier === 2 ? 11 : 4),
        hub_role: roleDesc,
        major_directions: [...nearbyLineIds]
          .slice(0, 5)
          .map((lid) => lineById.get(lid)?.properties.name)
          .filter(Boolean),
        metro_connections: curated?.metro ?? [],
        elevation_m: curated?.elev,
        status: 'operational',
      },
      geometry: {
        type: 'Point',
        coordinates: [st.lng, st.lat],
      },
    });
  }

  // Stats summary
  const bySpeed = {};
  const bySvc = {};
  const byStatus = {};
  let totalKm = 0;
  for (const lf of lineFeatures) {
    const p = lf.properties;
    totalKm += p.length_km;
    bySpeed[p.design_speed] = (bySpeed[p.design_speed] || 0) + 1;
    bySvc[p.service_type] = (bySvc[p.service_type] || 0) + 1;
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  }

  const linesOut = {
    type: 'FeatureCollection',
    metadata: {
      version: '2.0.0-national',
      updated_at: '2026-12-25',
      crs: 'WGS-84 / CGCS2000',
      description: '中国全国全量铁路路网（含客运高铁、普速客货共线及重载货运专线，覆盖 100–400 km/h，源自 OSM China + 公开在建规划干线）',
    },
    features: lineFeatures,
  };

  const stationsOut = {
    type: 'FeatureCollection',
    metadata: {
      version: '2.0.0-national',
      updated_at: '2026-12-25',
      crs: 'WGS-84 / CGCS2000',
    },
    features: stationFeatures,
  };

  const linesPath = path.join(OUT_DIR, 'china-rail-full.geojson');
  const stationsPath = path.join(OUT_DIR, 'china-stations-full.geojson');
  fs.writeFileSync(linesPath, JSON.stringify(linesOut));
  fs.writeFileSync(stationsPath, JSON.stringify(stationsOut));

  const linesMb = (fs.statSync(linesPath).size / 1024 / 1024).toFixed(2);
  const stationsMb = (fs.statSync(stationsPath).size / 1024 / 1024).toFixed(2);

  console.log('[4/4] BUILD COMPLETE!');
  console.log({
    linesCount: lineFeatures.length,
    totalRouteKm: totalKm,
    stationsCount: stationFeatures.length,
    stationTiers: {
      t1: stationFeatures.filter((s) => s.properties.tier === 1).length,
      t2: stationFeatures.filter((s) => s.properties.tier === 2).length,
      t3: stationFeatures.filter((s) => s.properties.tier === 3).length,
    },
    bySpeed,
    bySvc,
    byStatus,
    files: { linesMb: `${linesMb} MB`, stationsMb: `${stationsMb} MB` },
  });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
