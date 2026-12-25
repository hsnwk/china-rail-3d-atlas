#!/usr/bin/env python3
"""
中国高铁全息立体路网图谱 · OpenStreetMap Overpass 增量采集与标准化清洗脚本
========================================================================
功能：
1. 按 OSM Relation ID 或线路名称从 Overpass API 抓取真实铁路矢量轨迹（WGS-84）。
2. 自动拼接无序 Ways 为连续有序 LineString，并执行 Ramer-Douglas-Peucker 抽稀。
3. 可选调用免费 Open-Meteo Elevation API 批量采样真实高程（同时生成 3D 坐标与剖面图）。
4. 与现有 lines.geojson 增量合并：保留人工核验的工程属性（八纵八横通道、桥隧比、批复阶段），
   仅热更新几何轨迹、里程估算与高程剖面。
5. 输出标准 GeoJSON，可直接在前端「数据管理与热更新中心」一键上传替换。

用法示例：
  pip install -r scripts/requirements.txt
  python scripts/sync_osm_hsr.py --relation-id 2777087 --line-id jinghu-hsr --name "京沪高速铁路" --speed 350 --status operational --sample-elevation --out ./lines-synced.geojson
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
OPEN_METEO_ELEV_URL = "https://api.open-meteo.com/v1/elevation"


def haversine_km(p1: Tuple[float, float], p2: Tuple[float, float]) -> float:
    lon1, lat1 = math.radians(p1[0]), math.radians(p1[1])
    lon2, lat2 = math.radians(p2[0]), math.radians(p2[1])
    dlon = lon2 - lon1
    dlat = lat2 - lat1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(a))


def rdp_simplify(points: List[Tuple[float, float]], epsilon: float) -> List[Tuple[float, float]]:
    """Pure-Python Ramer-Douglas-Peucker simplification (epsilon in degrees, ~0.002 ≈ 200m)."""
    if len(points) < 3:
        return points

    start, end = points[0], points[-1]
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    denom = math.hypot(dx, dy)

    max_dist = -1.0
    max_idx = 0
    for i in range(1, len(points) - 1):
        px, py = points[i]
        if denom == 0:
            dist = math.hypot(px - start[0], py - start[1])
        else:
            dist = abs(dy * px - dx * py + end[0] * start[1] - end[1] * start[0]) / denom
        if dist > max_dist:
            max_dist = dist
            max_idx = i

    if max_dist > epsilon:
        left = rdp_simplify(points[: max_idx + 1], epsilon)
        right = rdp_simplify(points[max_idx:], epsilon)
        return left[:-1] + right
    return [start, end]


def query_overpass_relation(relation_id: int, timeout: int = 90) -> Dict[str, Any]:
    ql = f"""
    [out:json][timeout:{timeout}];
    relation({relation_id});
    (._;>>;);
    out body;
    """
    last_err: Optional[Exception] = None
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            resp = requests.post(endpoint, data={"data": ql}, timeout=timeout + 10)
            resp.raise_for_status()
            return resp.json()
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Overpass API 请求失败: {last_err}")


def chain_ways_to_linestring(osm_data: Dict[str, Any]) -> List[Tuple[float, float]]:
    """Assemble unordered railway ways from an OSM relation into a continuous coordinate chain."""
    nodes: Dict[int, Tuple[float, float]] = {}
    ways: List[List[Tuple[float, float]]] = []

    for el in osm_data.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = (round(el["lon"], 5), round(el["lat"], 5))

    for el in osm_data.get("elements", []):
        if el.get("type") == "way":
            tags = el.get("tags", {})
            # Skip station platforms / service sidings
            if tags.get("railway") not in {"rail", "construction", "proposed", "highspeed"}:
                continue
            if tags.get("service") in {"siding", "yard", "spur", "crossover"}:
                continue
            coords = [nodes[nid] for nid in el.get("nodes", []) if nid in nodes]
            if len(coords) >= 2:
                ways.append(coords)

    if not ways:
        raise ValueError("未从 Overpass 响应中解析出有效主线轨道 Ways")

    # Greedy nearest-endpoint chaining
    chain = list(ways.pop(0))
    while ways:
        head, tail = chain[0], chain[-1]
        best_i = 0
        best_mode = "append"
        best_dist = float("inf")

        for i, w in enumerate(ways):
            d_tail_start = haversine_km(tail, w[0])
            d_tail_end = haversine_km(tail, w[-1])
            d_head_end = haversine_km(head, w[-1])
            d_head_start = haversine_km(head, w[0])

            candidates = [
                (d_tail_start, "append"),
                (d_tail_end, "append_rev"),
                (d_head_end, "prepend"),
                (d_head_start, "prepend_rev"),
            ]
            d_min, mode = min(candidates, key=lambda x: x[0])
            if d_min < best_dist:
                best_dist = d_min
                best_i = i
                best_mode = mode

        nxt = ways.pop(best_i)
        # Skip outlier disconnected spurs (> 25km jump)
        if best_dist > 25.0:
            continue

        if best_mode == "append":
            chain.extend(nxt[1:])
        elif best_mode == "append_rev":
            chain.extend(list(reversed(nxt))[1:])
        elif best_mode == "prepend":
            chain = nxt[:-1] + chain
        else:
            chain = list(reversed(nxt))[:-1] + chain

    return chain


def sample_elevations(coords: List[Tuple[float, float]]) -> Tuple[List[List[float]], List[Dict[str, Any]]]:
    """Batch-sample real elevations via Open-Meteo Elevation API (100 points/req)."""
    elevations: List[float] = []
    batch_size = 90
    for i in range(0, len(coords), batch_size):
        batch = coords[i : i + batch_size]
        lats = ",".join(str(p[1]) for p in batch)
        lons = ",".join(str(p[0]) for p in batch)
        resp = requests.get(
            OPEN_METEO_ELEV_URL,
            params={"latitude": lats, "longitude": lons},
            timeout=25,
        )
        resp.raise_for_status()
        vals = resp.json().get("elevation", [])
        elevations.extend(vals if len(vals) == len(batch) else [100.0] * len(batch))

    coords_3d: List[List[float]] = []
    profile: List[Dict[str, Any]] = []
    cum_km = 0.0
    step = max(1, len(coords) // 24)

    for idx, ((lon, lat), elev) in enumerate(zip(coords, elevations)):
        if idx > 0:
            cum_km += haversine_km(coords[idx - 1], (lon, lat))
        elev_int = int(round(elev))
        coords_3d.append([lon, lat, elev_int])
        if idx % step == 0 or idx == len(coords) - 1:
            profile.append({"distance_km": int(round(cum_km)), "elevation_m": elev_int})

    return coords_3d, profile


def build_or_merge_feature(
    args: argparse.Namespace,
    coords_3d: List[List[float]],
    profile: List[Dict[str, Any]],
    total_km: int,
    existing_fc: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    fc = existing_fc or {
        "type": "FeatureCollection",
        "metadata": {"version": "1.0.0", "crs": "WGS-84 / CGCS2000"},
        "features": [],
    }

    target_idx = next(
        (i for i, f in enumerate(fc["features"]) if f.get("properties", {}).get("line_id") == args.line_id),
        None,
    )

    if target_idx is not None:
        feat = fc["features"][target_idx]
        feat["geometry"] = {"type": "LineString", "coordinates": coords_3d}
        if profile:
            feat["properties"]["elevation_profile"] = profile
        feat["properties"]["length_km"] = feat["properties"].get("length_km") or total_km
        print(f"[Merged] 已原地更新 {args.line_id} 几何坐标（{len(coords_3d)} 个顶点，约 {total_km} km）")
    else:
        sub_stage_default = {
            "operational": "operational",
            "under_construction": "under_construction",
            "planned": "feasibility_approved",
        }[args.status]
        new_feat = {
            "type": "Feature",
            "id": args.line_id,
            "properties": {
                "line_id": args.line_id,
                "name": args.name,
                "parent_line_id": args.line_id,
                "parent_line_name": args.name,
                "corridors": [c.strip() for c in args.corridors.split(",") if c.strip()],
                "status": args.status,
                "sub_stage": sub_stage_default,
                "design_speed": args.speed,
                "operating_speed": args.speed if args.status == "operational" else None,
                "length_km": total_km,
                "bridge_tunnel_ratio": None,
                "start_year": args.start_year,
                "open_year": args.open_year,
                "station_ids": [s.strip() for s in args.station_ids.split(",") if s.strip()],
                "elevation_profile": profile,
                "notes": f"由 OSM Relation #{args.relation_id} 自动同步生成。",
                "sources": [
                    {
                        "title": f"OpenStreetMap Relation #{args.relation_id}",
                        "url": f"https://www.openstreetmap.org/relation/{args.relation_id}",
                    }
                ],
            },
            "geometry": {"type": "LineString", "coordinates": coords_3d},
        }
        fc["features"].append(new_feat)
        print(f"[Added] 已新增 {args.line_id}（{len(coords_3d)} 个顶点，约 {total_km} km）")

    return fc


def main() -> int:
    parser = argparse.ArgumentParser(description="从 OSM Overpass API 同步并标准化中国高铁 GeoJSON")
    parser.add_argument("--relation-id", type=int, required=True, help="OSM route=railway 关系 ID")
    parser.add_argument("--line-id", type=str, required=True, help="本项目唯一区段 line_id")
    parser.add_argument("--name", type=str, required=True, help="线路中文名称")
    parser.add_argument("--speed", type=int, choices=[400, 350, 250, 200], default=350)
    parser.add_argument(
        "--status",
        type=str,
        choices=["operational", "under_construction", "planned"],
        default="operational",
    )
    parser.add_argument("--corridors", type=str, default="沿江通道", help="逗号分隔的八纵八横通道名")
    parser.add_argument("--station-ids", type=str, default="", help="逗号分隔的有序 station_id 列表")
    parser.add_argument("--start-year", type=int, default=None)
    parser.add_argument("--open-year", type=int, default=None)
    parser.add_argument("--epsilon", type=float, default=0.004, help="RDP 坐标抽稀容差（度，默认 0.004 ≈ 400m）")
    parser.add_argument("--sample-elevation", action="store_true", help="调用 Open-Meteo API 采样真实高程")
    parser.add_argument("--merge-with", type=Path, default=None, help="已有 lines.geojson 路径（用于增量合并）")
    parser.add_argument("--out", type=Path, default=Path("lines-synced.geojson"), help="输出文件路径")

    args = parser.parse_args()

    print(f"[1/4] 正在查询 Overpass API (relation={args.relation_id})...")
    raw = query_overpass_relation(args.relation_id)

    print("[2/4] 正在拼接轨道 Ways 并执行 Douglas-Peucker 抽稀...")
    chain = chain_ways_to_linestring(raw)
    simplified = rdp_simplify(chain, epsilon=args.epsilon)
    total_km = int(
        round(sum(haversine_km(simplified[i], simplified[i + 1]) for i in range(len(simplified) - 1)))
    )

    if args.sample_elevation:
        print(f"[3/4] 正在为 {len(simplified)} 个顶点采样真实地形高程...")
        coords_3d, profile = sample_elevations(simplified)
    else:
        print("[3/4] 跳过在线高程采样，写入默认高程占位（可加 --sample-elevation 开启）")
        coords_3d = [[p[0], p[1], 100] for p in simplified]
        profile = []

    existing_fc = None
    if args.merge_with and args.merge_with.exists():
        existing_fc = json.loads(args.merge_with.read_text(encoding="utf-8"))

    print(f"[4/4] 正在写入标准化 GeoJSON -> {args.out}")
    result_fc = build_or_merge_feature(args, coords_3d, profile, total_km, existing_fc)
    args.out.write_text(json.dumps(result_fc, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
