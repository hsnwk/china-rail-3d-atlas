# 全国全量高铁路网扩充与定时同步实操指南

本项目采用**数据与视图彻底解耦**架构。内置的 15 条代表性工程区段可直接体验所有 3D 地形、双维编码、八纵八横筛选与站点反查能力；当你准备扩充至全国全量路网（百余条高铁干线 + 数百座枢纽站）时，可按以下四步流水线安全演进。

---

## 1. 坐标系与地图合规准则（红线）

- **全链路统一 WGS-84 / CGCS2000**：MapLibre GL JS、AWS Terrarium 3D DEM、OpenStreetMap 铁路轨迹、自然资源部标准国界/省界 GeoJSON 以及天地图（`vec_w`/`img_w`）均严格处于 WGS-84 / CGCS2000 基准下。
- **严禁混入未纠偏的 GCJ-02 坐标**：高德/腾讯返回的坐标在国内存在 300–700 米非线性加密偏移，会导致铁路线偏离 3D 山谷与真实车站。若从外部抓取坐标，请务必确认其为 WGS-84（OSM、天地图、Wikidata、OpenRailwayMap 均为原生 WGS-84）。
- **国界底图替换**：默认内置的 `/public/data/china-provinces.geojson` 与 `/public/data/china-national.geojson` 已包含标准 34 省级行政区与南海十段线（`adcode: "100000_JD"`）；如需更新最新审图号标准底图，直接替换这两个文件即可，无需修改前端代码。

---

## 2. 利用 `sync_osm_hsr.py` 批量采集真实线路轨迹

### 2.1 安装脚本依赖
```bash
cd scripts
pip install -r requirements.txt
```

### 2.2 查找目标线路的 OSM Relation ID
1. 打开 [OpenRailwayMap](https://www.openrailwaymap.org/) 或 [OpenStreetMap](https://www.openstreetmap.org/)。
2. 搜索目标高铁（例如「京沪高速铁路」「沪昆高速铁路」「成达万高速铁路」），点击对应的 `route=railway` 关系（Relation）获取其数字 ID。

### 2.3 运行增量同步与高程采样
首先在网页右上角「**数据 → 导出**」下载当前的 `lines.geojson`，然后运行脚本合并新线路：

```bash
python scripts/sync_osm_hsr.py \
  --relation-id 2777087 \
  --line-id jinghu-hsr \
  --name "京沪高速铁路" \
  --speed 350 \
  --status operational \
  --corridors "京沪通道" \
  --station-ids "st-beijing-south,st-tianjin-south,st-jinan-west,st-xuzhou-east,st-nanjing-south,st-shanghai-hongqiao" \
  --sample-elevation \
  --merge-with ./lines.geojson \
  --out ./lines-merged.geojson
```

### 2.4 一键热替换预览
回到应用点击右上角「**数据**」按钮，上传生成的 `lines-merged.geojson`：
- 系统会自动执行 Schema 完整性校验；
- 校验通过后立即热更新 3D 地图、重建全部站点的多对多反查拓扑、重新计算去重里程，并自动持久化至浏览器 `IndexedDB`（支持数十 MB 级全国全量数据，不受 `localStorage` 5MB 上限限制）。

---

## 3. 工程区段建模最佳实践（避免数据失真）

1. **按状态分段，不要强行合并整条大干线**：例如「沪渝蓉沿江高铁」跨度大、各区段进度和时速不同，应按工程批复标段拆分为 `huyurong-beiyanjiang`、`huyurong-hewu`、`huyurong-wuyi`、`huyurong-yifu`、`chengyu-middle` 等独立 `line_id`，并用相同的 `parent_line_id: "huyurong-hsr"` 归组。
2. **单源维护多对多站点拓扑**：只需在 `lines.geojson` 的 `station_ids` 数组中按顺序填写经过的 `station_id`，严禁在 `stations.geojson` 中重复硬编码线路列表，彻底避免两份数据不同步。
3. **抽稀容差建议**：全国宏观视图 + 省级视图下，`--epsilon 0.003` ~ `0.005`（约 300–500 米）即可在保留真实弯道与过山形态的同时，将全国全量高铁总 GeoJSON 体积控制在 3–8 MB 以内，确保 60fps 丝滑缩放。

---

## 4. 定时自动化更新建议（GitHub Actions）

可将 `sync_osm_hsr.py` 与一份声明式的 `manifest.yaml`（记录全国百余条高铁的 `relation_id`、批复阶段与预计通车年份）放入 GitHub Actions 定时任务（每周运行一次），自动生成最新 `public/data/lines.geojson` 与 `public/data/stations.geojson` 并静态发布。
