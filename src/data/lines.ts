import type { HsrLineFeature, HsrLinesGeoJSON } from '../types/hsr';

type Coord3D = [number, number, number];

/**
 * Centripetal Catmull-Rom spline densifier so rail alignments follow smooth
 * realistic curves through every station and topographic inflection point.
 */
function smoothCorridor(anchors: Coord3D[], subdivisions = 5): Coord3D[] {
  if (anchors.length <= 2) return anchors;
  const out: Coord3D[] = [];
  const n = anchors.length;

  for (let i = 0; i < n - 1; i++) {
    const p0 = anchors[Math.max(0, i - 1)];
    const p1 = anchors[i];
    const p2 = anchors[i + 1];
    const p3 = anchors[Math.min(n - 1, i + 2)];

    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;

      const interp = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);

      const lng = Number(interp(p0[0], p1[0], p2[0], p3[0]).toFixed(5));
      const lat = Number(interp(p0[1], p1[1], p2[1], p3[1]).toFixed(5));
      const elev = Math.max(0, Math.round(interp(p0[2], p1[2], p2[2], p3[2])));
      out.push([lng, lat, elev]);
    }
  }
  out.push(anchors[n - 1]);
  return out;
}

const RAW_LINES: HsrLineFeature[] = [
  // 1. 京沪高速铁路 (350 已建)
  {
    type: 'Feature',
    id: 'jinghu-hsr',
    properties: {
      line_id: 'jinghu-hsr',
      name: '京沪高速铁路',
      parent_line_id: 'jinghu-hsr',
      parent_line_name: '京沪高铁',
      corridors: ['京沪通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 350,
      operating_speed: 350,
      length_km: 1318,
      bridge_tunnel_ratio: 86.5,
      start_year: 2008,
      open_year: 2011,
      station_ids: [
        'st-beijing-south',
        'st-tianjin-south',
        'st-jinan-west',
        'st-qufu-east',
        'st-xuzhou-east',
        'st-bengbu-south',
        'st-nanjing-south',
        'st-suzhou-north',
        'st-shanghai-hongqiao',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 44, label: '北京南' },
        { distance_km: 122, elevation_m: 8, label: '天津南' },
        { distance_km: 260, elevation_m: 15, label: '沧州/德州平原' },
        { distance_km: 406, elevation_m: 31, label: '济南西' },
        { distance_km: 480, elevation_m: 148, label: '泰山南麓丘陵' },
        { distance_km: 535, elevation_m: 68, label: '曲阜东' },
        { distance_km: 692, elevation_m: 36, label: '徐州东' },
        { distance_km: 848, elevation_m: 24, label: '蚌埠南' },
        { distance_km: 1023, elevation_m: 19, label: '南京南（跨长江）' },
        { distance_km: 1237, elevation_m: 5, label: '苏州北' },
        { distance_km: 1318, elevation_m: 5, label: '上海虹桥' },
      ],
      notes: '中国首条一次性建成里程最长、技术标准最高的南北高速干线，2017 年起复兴号实现 350km/h 常态化商业运营。',
      sources: [
        { title: '国铁集团 · 京沪高铁运营概况', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [116.3789, 39.8652, 44],
        [116.715, 39.485, 16],
        [117.0587, 39.0574, 8],
        [116.785, 38.308, 12],
        [116.382, 37.445, 22],
        [116.8913, 36.6687, 31],
        [117.065, 36.135, 148],
        [117.0715, 35.5562, 68],
        [117.285, 34.865, 45],
        [117.3059, 34.2673, 36],
        [117.168, 33.615, 29],
        [117.4417, 32.9006, 24],
        [118.235, 32.332, 34],
        [118.7978, 31.9687, 19],
        [119.445, 32.148, 14],
        [120.025, 31.825, 9],
        [120.6425, 31.4216, 5],
        [121.3204, 31.1941, 5],
      ]),
    },
  },

  // 2. 京广高铁·京武段 (350 已建)
  {
    type: 'Feature',
    id: 'jingguang-jingwu',
    properties: {
      line_id: 'jingguang-jingwu',
      name: '京广高铁·京武段',
      parent_line_id: 'jingguang-hsr',
      parent_line_name: '京广高速铁路',
      corridors: ['京哈—京港澳通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 350,
      operating_speed: 350,
      length_km: 1229,
      bridge_tunnel_ratio: 78.4,
      start_year: 2008,
      open_year: 2012,
      station_ids: [
        'st-beijing-fengtai',
        'st-shijiazhuang',
        'st-zhengzhou-east',
        'st-wuhan',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 48, label: '北京丰台' },
        { distance_km: 145, elevation_m: 32, label: '保定东' },
        { distance_km: 281, elevation_m: 76, label: '石家庄' },
        { distance_km: 458, elevation_m: 64, label: '邯郸东' },
        { distance_km: 693, elevation_m: 96, label: '郑州东（跨黄河）' },
        { distance_km: 895, elevation_m: 82, label: '驻马店西' },
        { distance_km: 1025, elevation_m: 185, label: '大别山/桐柏山过渡带' },
        { distance_km: 1229, elevation_m: 29, label: '武汉' },
      ],
      notes: '2022 年 6 月完成安全标准示范线建设，率先实现京武段 350km/h 高标运营，串联京津冀、中原与长江中游城市群。',
      sources: [
        { title: '京广高铁京武段 350km/h 高标运营公告', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [116.3025, 39.8528, 48],
        [115.965, 39.425, 38],
        [115.565, 38.865, 32],
        [114.4848, 38.0112, 76],
        [114.535, 37.075, 68],
        [114.568, 36.595, 64],
        [114.375, 36.075, 78],
        [113.945, 35.315, 86],
        [113.7789, 34.7591, 96],
        [113.865, 34.015, 84],
        [114.045, 33.015, 82],
        [114.125, 32.145, 138],
        [114.215, 31.385, 175],
        [114.4246, 30.6075, 29],
      ]),
    },
  },

  // 3. 郑渝高速铁路 (350 已建，山区桥隧经典)
  {
    type: 'Feature',
    id: 'zhengyu-hsr',
    properties: {
      line_id: 'zhengyu-hsr',
      name: '郑渝高速铁路',
      parent_line_id: 'zhengyu-hsr',
      parent_line_name: '郑渝高铁',
      corridors: ['呼南通道', '沿江通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 350,
      operating_speed: 350,
      length_km: 1068,
      bridge_tunnel_ratio: 76.8,
      start_year: 2015,
      open_year: 2022,
      station_ids: [
        'st-zhengzhou-east',
        'st-nanyang-east',
        'st-xiangyang-east',
        'st-shennongjia',
        'st-wushan',
        'st-wanzhou-north',
        'st-chongqing-north',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 96, label: '郑州东' },
        { distance_km: 185, elevation_m: 156, label: '平顶山西' },
        { distance_km: 278, elevation_m: 132, label: '南阳东' },
        { distance_km: 389, elevation_m: 74, label: '襄阳东' },
        { distance_km: 525, elevation_m: 525, label: '神农架（大巴山东麓）' },
        { distance_km: 615, elevation_m: 645, label: '巴东/巫山特长隧道群' },
        { distance_km: 678, elevation_m: 412, label: '巫山' },
        { distance_km: 822, elevation_m: 295, label: '万州北' },
        { distance_km: 955, elevation_m: 318, label: '垫江/长寿丘陵' },
        { distance_km: 1068, elevation_m: 252, label: '重庆北' },
      ],
      notes: '2022 年 6 月全线贯通，襄阳东至万州北段穿越神农架、大巴山与三峡库区，桥隧比高达 91.6%，被誉为“中国桥隧博物馆”。',
      sources: [
        { title: '郑渝高铁全线贯通技术总结', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [113.7789, 34.7591, 96],
        [113.525, 34.265, 138],
        [113.145, 33.745, 156],
        [112.6424, 33.0128, 132],
        [112.415, 32.515, 98],
        [112.2412, 32.0432, 74],
        [111.585, 31.785, 295],
        [110.7224, 31.3485, 525],
        [110.315, 31.185, 645],
        [109.9045, 31.1128, 412],
        [109.465, 31.025, 365],
        [108.925, 30.945, 335],
        [108.4046, 30.8615, 295],
        [107.765, 30.515, 348],
        [107.125, 29.965, 298],
        [106.5498, 29.6095, 252],
      ]),
    },
  },

  // 4. 西成高速铁路 (250 已建，穿越秦岭)
  {
    type: 'Feature',
    id: 'xicheng-hsr',
    properties: {
      line_id: 'xicheng-hsr',
      name: '西成高速铁路',
      parent_line_id: 'xicheng-hsr',
      parent_line_name: '西成高铁',
      corridors: ['京昆通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 250,
      operating_speed: 250,
      length_km: 658,
      bridge_tunnel_ratio: 82.1,
      start_year: 2012,
      open_year: 2017,
      station_ids: [
        'st-xian-north',
        'st-hanzhong',
        'st-guangyuan',
        'st-mianyang',
        'st-chengdu-east',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 388, label: '西安北' },
        { distance_km: 65, elevation_m: 445, label: '鄠邑（秦岭北麓）' },
        { distance_km: 128, elevation_m: 1320, label: '秦岭天华山隧道群（25‰ 长大坡道）' },
        { distance_km: 185, elevation_m: 865, label: '佛坪' },
        { distance_km: 242, elevation_m: 512, label: '汉中盆地' },
        { distance_km: 340, elevation_m: 790, label: '大巴山/米仓山' },
        { distance_km: 382, elevation_m: 492, label: '广元' },
        { distance_km: 545, elevation_m: 468, label: '绵阳' },
        { distance_km: 658, elevation_m: 496, label: '成都东' },
      ],
      notes: '我国首条穿越秦岭山脉的高速铁路，拥有连续 45 公里 25‰ 长大坡道和长达 134 公里的秦岭隧道群。',
      sources: [
        { title: '西成高铁穿越秦岭工程档案', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [108.9388, 34.3766, 388],
        [108.605, 34.105, 445],
        [108.285, 33.765, 1320],
        [107.985, 33.525, 865],
        [107.525, 33.245, 620],
        [107.0318, 33.0815, 512],
        [106.315, 32.835, 790],
        [105.8152, 32.4396, 492],
        [105.455, 32.025, 560],
        [104.7034, 31.4628, 468],
        [104.385, 31.085, 485],
        [104.1415, 30.6305, 496],
      ]),
    },
  },

  // 5. 渝昆高铁·川渝段 (350 已建)
  {
    type: 'Feature',
    id: 'yukun-chuanyu',
    properties: {
      line_id: 'yukun-chuanyu',
      name: '渝昆高铁·川渝段',
      parent_line_id: 'yukun-hsr',
      parent_line_name: '渝昆高速铁路',
      corridors: ['京昆通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 350,
      operating_speed: 350,
      length_km: 192,
      bridge_tunnel_ratio: 78.5,
      start_year: 2019,
      open_year: 2024,
      station_ids: ['st-chongqing-west', 'st-luzhou-east', 'st-yibin'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 268, label: '重庆西' },
        { distance_km: 58, elevation_m: 312, label: '永川南' },
        { distance_km: 118, elevation_m: 285, label: '泸州东（跨沱江/长江）' },
        { distance_km: 192, elevation_m: 308, label: '宜宾' },
      ],
      notes: '2024 年 9 月 29 日正式开通运营，重庆至宜宾最快缩短至 48 分钟，构成京昆通道西南先行贯通段。',
      sources: [
        { title: '渝昆高铁川渝段开通运营报道', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [106.4375, 29.5034, 268],
        [106.165, 29.315, 295],
        [105.885, 29.245, 312],
        [105.5125, 28.9182, 285],
        [105.015, 28.835, 294],
        [104.5882, 28.7245, 308],
      ]),
    },
  },

  // 6. 渝昆高铁·云贵段 (350 在建，爬升云贵高原)
  {
    type: 'Feature',
    id: 'yukun-yungui',
    properties: {
      line_id: 'yukun-yungui',
      name: '渝昆高铁·云贵段（宜宾—昆明南）',
      parent_line_id: 'yukun-hsr',
      parent_line_name: '渝昆高速铁路',
      corridors: ['京昆通道'],
      status: 'under_construction',
      sub_stage: 'under_construction',
      design_speed: 350,
      operating_speed: null,
      length_km: 507,
      bridge_tunnel_ratio: 87.4,
      start_year: 2021,
      open_year: 2027,
      station_ids: ['st-yibin', 'st-zhaotong-east', 'st-kunming-south'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 308, label: '宜宾（四川盆地南缘）' },
        { distance_km: 95, elevation_m: 840, label: '筠连/彝良（大娄山爬坡）' },
        { distance_km: 185, elevation_m: 1580, label: '炳辉特长隧道群' },
        { distance_km: 235, elevation_m: 1925, label: '昭通东' },
        { distance_km: 345, elevation_m: 2180, label: '会泽高原台地' },
        { distance_km: 430, elevation_m: 2040, label: '寻甸/长水机场' },
        { distance_km: 507, elevation_m: 1918, label: '昆明南' },
      ],
      notes: '350km/h 级罕见大高差爬坡高铁，从海拔 300 米的川南江谷连续攀升至海拔 2,180 米的乌蒙山云贵高原，桥隧比超 87%。',
      sources: [
        { title: '京昆高铁西昆公司 · 渝昆云南段建设进展', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [104.5882, 28.7245, 308],
        [104.515, 28.145, 840],
        [104.145, 27.715, 1580],
        [103.7885, 27.3264, 1925],
        [103.325, 26.425, 2180],
        [103.165, 25.565, 2040],
        [102.935, 25.105, 1965],
        [102.8608, 24.8658, 1918],
      ]),
    },
  },

  // 7. 成渝中线高速铁路 (400 预留/试验级，在建)
  {
    type: 'Feature',
    id: 'chengyu-middle',
    properties: {
      line_id: 'chengyu-middle',
      name: '成渝中线高速铁路（400 预留试验段）',
      parent_line_id: 'huyurong-hsr',
      parent_line_name: '沪渝蓉沿江高速铁路',
      corridors: ['沿江通道'],
      status: 'under_construction',
      sub_stage: 'under_construction',
      design_speed: 400,
      operating_speed: null,
      length_km: 292,
      bridge_tunnel_ratio: 78.2,
      start_year: 2022,
      open_year: 2027,
      station_ids: ['st-chengdu', 'st-dazu-shike', 'st-chongqing-north'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 502, label: '成都' },
        { distance_km: 52, elevation_m: 472, label: '简州（龙泉山隧道）' },
        { distance_km: 125, elevation_m: 410, label: '乐至/安岳（400km/h 高标段）' },
        { distance_km: 192, elevation_m: 378, label: '大足石刻' },
        { distance_km: 245, elevation_m: 325, label: '铜梁/中梁山隧道' },
        { distance_km: 292, elevation_m: 252, label: '重庆北' },
      ],
      notes: '我国建设标准最高的高速铁路之一，大足石刻至简州区段按 400km/h 试验与提速条件预留，未来将支撑 CR450 动车组实现成渝 50 分钟直达。',
      sources: [
        { title: '成渝中线高铁 400km/h 预留技术标准披露', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [104.0736, 30.6968, 502],
        [104.585, 30.395, 472],
        [105.055, 30.225, 420],
        [105.365, 30.085, 405],
        [105.7218, 29.7425, 378],
        [106.065, 29.785, 335],
        [106.345, 29.685, 315],
        [106.5498, 29.6095, 252],
      ]),
    },
  },

  // 8. 雄商高速铁路 (350 联调联试)
  {
    type: 'Feature',
    id: 'xiongshang-hsr',
    properties: {
      line_id: 'xiongshang-hsr',
      name: '雄商高速铁路',
      parent_line_id: 'jinggangtai-hsr',
      parent_line_name: '京港（台）通道北段',
      corridors: ['京港（台）通道'],
      status: 'under_construction',
      sub_stage: 'joint_testing',
      design_speed: 350,
      operating_speed: null,
      length_km: 552,
      bridge_tunnel_ratio: 93.8,
      start_year: 2022,
      open_year: 2026,
      station_ids: [
        'st-xiongan',
        'st-hengshui-south',
        'st-liaocheng-west',
        'st-heze-east',
        'st-shangqiu',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 12, label: '雄安' },
        { distance_km: 158, elevation_m: 23, label: '衡水南' },
        { distance_km: 315, elevation_m: 34, label: '聊城西' },
        { distance_km: 380, elevation_m: 45, label: '台前/跨黄河特大桥' },
        { distance_km: 452, elevation_m: 48, label: '菏泽东' },
        { distance_km: 552, elevation_m: 52, label: '商丘' },
      ],
      notes: '京港（台）通道关键北段，穿行华北平原以桥代路占比超 93%，2026 年进入铺轨精调与联调联试收官冲刺期。',
      sources: [
        { title: '雄商高铁全线联调联试与节点推进报告', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [116.1782, 39.0486, 12],
        [116.065, 38.685, 14],
        [115.865, 38.185, 18],
        [115.6584, 37.6562, 23],
        [115.725, 37.065, 28],
        [115.8819, 36.4472, 34],
        [115.785, 35.885, 45],
        [115.5678, 35.2226, 48],
        [115.615, 34.815, 50],
        [115.6525, 34.4426, 52],
      ]),
    },
  },

  // 9. 沪渝蓉沿江高铁·北沿江段 (350 在建)
  {
    type: 'Feature',
    id: 'huyurong-beiyanjiang',
    properties: {
      line_id: 'huyurong-beiyanjiang',
      name: '沪渝蓉沿江高铁·北沿江段',
      parent_line_id: 'huyurong-hsr',
      parent_line_name: '沪渝蓉沿江高速铁路',
      corridors: ['沿江通道'],
      status: 'under_construction',
      sub_stage: 'under_construction',
      design_speed: 350,
      operating_speed: null,
      length_km: 554,
      bridge_tunnel_ratio: 89.2,
      start_year: 2022,
      open_year: 2028,
      station_ids: [
        'st-shanghai-baoshan',
        'st-nantong',
        'st-yangzhou-east',
        'st-nanjing-north',
        'st-hefei-south',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 6, label: '上海宝山' },
        { distance_km: 48, elevation_m: -38, label: '崇太长江隧道（水下盾构）' },
        { distance_km: 122, elevation_m: 6, label: '南通' },
        { distance_km: 268, elevation_m: 9, label: '扬州东' },
        { distance_km: 376, elevation_m: 22, label: '南京北' },
        { distance_km: 554, elevation_m: 28, label: '合肥南' },
      ],
      notes: '控制性工程崇太长江隧道为全球独头掘进最长高铁水下盾构隧道，建成后将彻底打通长江北岸 350km/h 大通道。',
      sources: [
        { title: '长江沿岸铁路集团 · 沪渝蓉北沿江段工程动态', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [121.4525, 31.4048, 6],
        [121.385, 31.655, 4],
        [121.145, 31.895, 5],
        [120.8586, 32.0638, 6],
        [120.225, 32.345, 8],
        [119.5146, 32.3924, 9],
        [119.045, 32.285, 15],
        [118.6742, 32.1649, 22],
        [118.185, 32.065, 36],
        [117.725, 31.925, 32],
        [117.2912, 31.7975, 28],
      ]),
    },
  },

  // 10. 沪渝蓉沿江高铁·合武段 (350 在建)
  {
    type: 'Feature',
    id: 'huyurong-hewu',
    properties: {
      line_id: 'huyurong-hewu',
      name: '沪渝蓉沿江高铁·合武段',
      parent_line_id: 'huyurong-hsr',
      parent_line_name: '沪渝蓉沿江高速铁路',
      corridors: ['沿江通道'],
      status: 'under_construction',
      sub_stage: 'under_construction',
      design_speed: 350,
      operating_speed: null,
      length_km: 360,
      bridge_tunnel_ratio: 84.6,
      start_year: 2024,
      open_year: 2028,
      station_ids: ['st-hefei-south', 'st-macheng-north', 'st-wuhan'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 28, label: '合肥南' },
        { distance_km: 95, elevation_m: 78, label: '六安北' },
        { distance_km: 172, elevation_m: 315, label: '金寨/大别山隧道群' },
        { distance_km: 245, elevation_m: 68, label: '麻城北' },
        { distance_km: 360, elevation_m: 29, label: '武汉' },
      ],
      notes: '替换既有 250km/h 合武铁路的 350km/h 高标准新干线，穿越皖鄂大别山区，使合肥至武汉缩短至约 1 小时。',
      sources: [
        { title: '国铁集团 · 合武高铁开工建设批复', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [117.2912, 31.7975, 28],
        [116.525, 31.765, 78],
        [115.865, 31.545, 285],
        [115.465, 31.385, 315],
        [115.0258, 31.2248, 68],
        [114.685, 30.925, 42],
        [114.4246, 30.6075, 29],
      ]),
    },
  },

  // 11. 沪渝蓉沿江高铁·宜涪段 (350 初设批复/规划筹建)
  {
    type: 'Feature',
    id: 'huyurong-yifu',
    properties: {
      line_id: 'huyurong-yifu',
      name: '沪渝蓉沿江高铁·宜涪段',
      parent_line_id: 'huyurong-hsr',
      parent_line_name: '沪渝蓉沿江高速铁路',
      corridors: ['沿江通道'],
      status: 'planned',
      sub_stage: 'preliminary_design',
      design_speed: 350,
      operating_speed: null,
      length_km: 471,
      bridge_tunnel_ratio: 94.2,
      start_year: 2025,
      open_year: 2031,
      station_ids: [
        'st-yichang-north',
        'st-enshi-south',
        'st-fuling-north',
        'st-chongqing-east',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 138, label: '宜昌北' },
        { distance_km: 92, elevation_m: 685, label: '五峰（喀斯特岩溶山区）' },
        { distance_km: 215, elevation_m: 465, label: '恩施南' },
        { distance_km: 298, elevation_m: 985, label: '利川/齐岳山分水岭' },
        { distance_km: 382, elevation_m: 256, label: '涪陵北' },
        { distance_km: 471, elevation_m: 292, label: '重庆东' },
      ],
      notes: '沿江 350km/h 高铁全线地质最复杂、桥隧比最高（94.2%）区段，穿越鄂西与渝东深切岩溶峡谷，连通重庆东站。',
      sources: [
        { title: '宜昌至涪陵高铁初步设计批复信息', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [111.3396, 30.8625, 138],
        [110.925, 30.485, 420],
        [110.345, 30.185, 685],
        [109.4932, 30.2286, 465],
        [108.925, 30.265, 985],
        [108.165, 30.015, 620],
        [107.3075, 29.7458, 256],
        [106.965, 29.585, 275],
        [106.6632, 29.4556, 292],
      ]),
    },
  },

  // 12. 渝贵高速铁路 350 新线 (可研批复)
  {
    type: 'Feature',
    id: 'yugui-new-hsr',
    properties: {
      line_id: 'yugui-new-hsr',
      name: '渝贵高速铁路（350 新线）',
      parent_line_id: 'yugui-new-hsr',
      parent_line_name: '渝贵高铁',
      corridors: ['包（银）海通道', '兰（西）广通道'],
      status: 'planned',
      sub_stage: 'feasibility_approved',
      design_speed: 350,
      operating_speed: null,
      length_km: 368,
      bridge_tunnel_ratio: 88.6,
      start_year: 2027,
      open_year: 2032,
      station_ids: ['st-chongqing-east', 'st-zunyi', 'st-guiyang-east'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 292, label: '重庆东' },
        { distance_km: 68, elevation_m: 410, label: '綦江南' },
        { distance_km: 148, elevation_m: 1185, label: '大娄山/娄山关越岭' },
        { distance_km: 225, elevation_m: 855, label: '遵义' },
        { distance_km: 302, elevation_m: 1020, label: '息烽（跨乌江）' },
        { distance_km: 368, elevation_m: 1128, label: '贵阳东' },
      ],
      notes: '为突破既有 200km/h 渝贵客货共线运能瓶颈而规划的 350km/h 客运专线，补强西南出海大通道，将渝贵旅行时间压缩至 1.2 小时。',
      sources: [
        { title: '重庆—贵州高速铁路前期可研推进信息', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [106.6632, 29.4556, 292],
        [106.655, 29.015, 410],
        [106.845, 28.425, 1185],
        [106.9896, 27.7165, 855],
        [106.795, 27.145, 1020],
        [106.7595, 26.6788, 1128],
      ]),
    },
  },

  // 13. 广清永高速铁路 (中长期规划)
  {
    type: 'Feature',
    id: 'guangqingyong-hsr',
    properties: {
      line_id: 'guangqingyong-hsr',
      name: '广清永高速铁路',
      parent_line_id: 'guangqingyong-hsr',
      parent_line_name: '广清永高铁',
      corridors: ['呼南通道', '京哈—京港澳通道'],
      status: 'planned',
      sub_stage: 'long_term_plan',
      design_speed: 350,
      operating_speed: null,
      length_km: 402,
      bridge_tunnel_ratio: 83.5,
      start_year: null,
      open_year: null,
      station_ids: ['st-yongzhou', 'st-qingyuan', 'st-guangzhou-north'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 124, label: '永州' },
        { distance_km: 135, elevation_m: 380, label: '宁远/南岭山脉' },
        { distance_km: 245, elevation_m: 245, label: '连州/阳山喀斯特' },
        { distance_km: 348, elevation_m: 28, label: '清远' },
        { distance_km: 402, elevation_m: 18, label: '广州北' },
      ],
      notes: '纳入中长期铁路网规划研究的新通道，可有效分流京广高铁武广段饱和运量，并形成呼南通道直通粤港澳大湾区的 350km/h 新径路。',
      sources: [
        { title: '湘粤两省广清永高铁中长期规划联动研究', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [111.6132, 26.4728, 124],
        [111.965, 25.645, 380],
        [112.385, 24.825, 245],
        [112.785, 24.225, 125],
        [113.1128, 23.6815, 28],
        [113.2036, 23.3775, 18],
      ]),
    },
  },

  // 14. 川藏铁路·拉林段 (200 级高原双源复兴号，已建)
  {
    type: 'Feature',
    id: 'sichuan-tibet-lalin',
    properties: {
      line_id: 'sichuan-tibet-lalin',
      name: '川藏铁路·拉林段（拉萨—林芝）',
      parent_line_id: 'sichuan-tibet',
      parent_line_name: '川藏铁路',
      corridors: ['川藏战略通道'],
      status: 'operational',
      sub_stage: 'operational',
      design_speed: 200,
      operating_speed: 160,
      length_km: 435,
      bridge_tunnel_ratio: 74.6,
      start_year: 2014,
      open_year: 2021,
      station_ids: ['st-lhasa', 'st-shannan', 'st-linzhi'],
      elevation_profile: [
        { distance_km: 0, elevation_m: 3641, label: '拉萨' },
        { distance_km: 86, elevation_m: 3585, label: '贡嘎（雅鲁藏布江河谷）' },
        { distance_km: 158, elevation_m: 3560, label: '山南' },
        { distance_km: 248, elevation_m: 3285, label: '桑日/加查峡谷' },
        { distance_km: 342, elevation_m: 3110, label: '朗县' },
        { distance_km: 435, elevation_m: 2985, label: '林芝' },
      ],
      notes: '西藏首条电气化铁路，全线 16 次跨越雅鲁藏布江，90% 以上线路位于海拔 3,000 米以上，2021 年 6 月开通复兴号高原内电双源动车组。',
      sources: [
        { title: '国铁集团 · 拉林铁路开通运营档案', url: 'https://www.china-railway.com.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [91.0736, 29.6258, 3641],
        [91.185, 29.335, 3585],
        [91.7738, 29.2368, 3560],
        [92.585, 29.155, 3285],
        [93.125, 29.045, 3110],
        [93.865, 29.195, 3040],
        [94.3765, 29.5665, 2985],
      ]),
    },
  },

  // 15. 川藏铁路·雅林段 (200 级，在建世纪工程，七起八伏)
  {
    type: 'Feature',
    id: 'sichuan-tibet-yalin',
    properties: {
      line_id: 'sichuan-tibet-yalin',
      name: '川藏铁路·雅林段（雅安—林芝）',
      parent_line_id: 'sichuan-tibet',
      parent_line_name: '川藏铁路',
      corridors: ['川藏战略通道'],
      status: 'under_construction',
      sub_stage: 'under_construction',
      design_speed: 200,
      operating_speed: null,
      length_km: 1011,
      bridge_tunnel_ratio: 95.8,
      start_year: 2020,
      open_year: 2032,
      station_ids: [
        'st-yaan',
        'st-kangding',
        'st-litang',
        'st-changdu',
        'st-bomi',
        'st-linzhi',
      ],
      elevation_profile: [
        { distance_km: 0, elevation_m: 622, label: '雅安（四川盆地）' },
        { distance_km: 112, elevation_m: 2560, label: '康定（跨大渡河/折多山）' },
        { distance_km: 215, elevation_m: 2620, label: '雅江（跨雅砻江）' },
        { distance_km: 318, elevation_m: 4014, label: '理塘高原' },
        { distance_km: 445, elevation_m: 2580, label: '巴塘（跨金沙江深谷）' },
        { distance_km: 565, elevation_m: 3820, label: '芒康/澜沧江越岭' },
        { distance_km: 642, elevation_m: 3250, label: '昌都' },
        { distance_km: 748, elevation_m: 4320, label: '邦达/怒江分水岭（最高峰）' },
        { distance_km: 865, elevation_m: 2730, label: '波密（帕隆藏布峡谷）' },
        { distance_km: 952, elevation_m: 3420, label: '色季拉山特长隧道' },
        { distance_km: 1011, elevation_m: 2985, label: '林芝' },
      ],
      notes: '人类铁路建设史上地形地质最极端复杂的世纪工程，纵贯横断山脉“七起八伏”，累计爬升超 14,000 米，桥隧比高达 95.8%。',
      sources: [
        { title: '国家发改委 · 川藏铁路雅安至林芝段可研批复', url: 'https://www.ndrc.gov.cn/' },
      ],
    },
    geometry: {
      type: 'LineString',
      coordinates: smoothCorridor([
        [103.0462, 30.0085, 622],
        [102.385, 29.965, 1680],
        [101.9625, 30.0528, 2560],
        [101.015, 30.032, 2620],
        [100.2705, 29.9968, 4014],
        [99.105, 30.005, 2580],
        [98.485, 30.685, 3820],
        [97.1725, 31.1422, 3250],
        [96.915, 30.485, 4320],
        [95.7685, 29.8588, 2730],
        [94.965, 29.745, 3420],
        [94.3765, 29.5665, 2985],
      ]),
    },
  },
];

export const BUILTIN_LINES_GEOJSON: HsrLinesGeoJSON = {
  type: 'FeatureCollection',
  metadata: {
    version: '1.0.0',
    updated_at: '2026-12-25',
    crs: 'WGS-84 / CGCS2000',
    description:
      '中国高铁全息立体路网图谱 · 内置高精度示范工程区段数据集（15 条代表性区段，覆盖 400/350/250/200 四级时速与六大建设阶段）',
  },
  features: RAW_LINES,
};
