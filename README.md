# 中国高铁全息立体路网图谱（China HSR 3D Atlas）

高美学水准的 3D 地形高速铁路交互式可视化图谱，采用 **Editorial Cartography（现代精绘制图学）+ 瑞士铁路信息图** 风格，全链路统一 **WGS-84 / CGCS2000** 坐标系。

## 核心特性

- **真实 3D 地形与合规底图**：内置 AWS Terrarium DEM 地形山体阴影 + 本地标准 34 省级行政区/国家外轮廓/南海十段线 GeoJSON；支持在设置面板无缝接入**天地图 WGS-84 官方矢量/影像底图**。
- **混合 WebGL 渲染管线**：MapLibre GL JS 原生多层管线实现 3D 地形零穿模贴合、双维视觉编码（建设状态 = 线型；设计时速 = 色系）、GPU `feature-state` Focus Mode 与三级 LOD 站点避让；Deck.gl `TripsLayer` 叠加在建线路柔和流光脉动。
- **工程区段模型与拓扑反查**：`lines.geojson` 与 `stations.geojson` 严格解耦，通过 `station_ids` 自动构建多对多反查索引；点击任意枢纽站即可查看全部途经的已建/在建/规划线路，悬停预览、点击平滑 `flyTo` 聚焦。
- **工程分析抽屉与高程剖面图**：展示桥隧比、设计/运营时速、开工/通车年份、可点击沿线站点序列及 Recharts 沿线地形高程剖面图。
- **2008–2035 时间轴演进与动态去重里程看板**：支持严格历史演进播放与 2035 远期全景展示，实时计算已开通口径与含在建/规划远期口径去重里程。
- **数据管理热更新与外部抓取脚本**：支持上传本地 GeoJSON 即时校验热替换、在线修订单条线路状态并导出（自动持久化至浏览器 `IndexedDB`），附带 `scripts/sync_osm_hsr.py` 对接 OSM Overpass API。

## 本地运行

```bash
npm install
npm run dev
```

## 目录结构

```text
china-hsr-atlas/
├── public/data/
│   ├── china-national.geojson      # 标准中国国界外轮廓（WGS-84）
│   └── china-provinces.geojson     # 标准 34 省级行政区 + 南海十段线
├── src/
│   ├── config/theme.ts             # 双主题制图色板、时速色系与八纵八横通道定义
│   ├── types/hsr.ts                # 标准化工程区段与站点 GeoJSON Schema
│   ├── data/
│   │   ├── stations.ts             # 内置 45 座真实坐标枢纽与沿线站点
│   │   └── lines.ts                # 内置 15 条代表性工程区段与真实高程剖面
│   ├── map/mapStyle.ts             # MapLibre 3D DEM 地形、合规边界与双维图层样式
│   ├── utils/
│   │   ├── topology.ts             # 多对多自动反查索引、时间轴演算、里程去重与校验
│   │   └── storage.ts              # IndexedDB 数据持久化与 JSON 导出
│   └── components/                 # 地图画布、搜索、控制栏、站点卡、抽屉、时间轴与弹窗
├── scripts/
│   ├── sync_osm_hsr.py             # OSM Overpass 抓取、RDP 抽稀与高程采样同步脚本
│   └── requirements.txt
└── docs/DATA_EXPANSION_GUIDE.md    # 全量全国高铁路网扩充实操指南
```
