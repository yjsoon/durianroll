"""Generate named park areas and landing points for Durian Roll.

Uses the NParks track, parks/reserves and URA park layers on data.gov.sg.
See PARKS.txt for downloads and limitations. No game code uses Python.
"""

import argparse
import json
from collections import defaultdict, Counter
from pathlib import Path
import math
import re
import numpy as np
import shapely as sh
from build_grounds import pieces, project, raw, read, root, src
from build_habitats import polys

aliases = {
    "PUNGGOL WATERWAY": "Punggol Waterway Park",
    "PUNGGOL PROMENADE NATURE WALK": "Punggol Promenade Nature Walk",
    "PUNGGOL PROMENADE RIVERSIDE WALK": "Punggol Promenade Riverside Walk",
    "SG API API PARK": "Sungei Api Api Park",
    "DHOBY GHAUT GREEN": "Dhoby Ghaut Green",
    "TANJONG RHU PROMENADE": "Tanjong Rhu Promenade",
    "JLG: LAKESIDE GARDEN": "Lakeside Garden",
    "CHINESE GARDENS": "Chinese Garden",
    "JAPANESE GARDENS": "Japanese Garden",
    "PEARL'S HILL CITY PARK": "Pearl’s Hill City Park",
    "MACRITCHIE RESERVOIR PARK": "MacRitchie Reservoir Park",
    "LABRADOR": "Labrador Nature Park",
    "DAIRY FARM": "Dairy Farm Nature Park",
    "BUKIT TIMAH": "Bukit Timah Nature Reserve",
    "ZHENGHUA": "Zhenghua Nature Park",
    "THOMSON": "Thomson Nature Park",
    "CHESTNUT": "Chestnut Nature Park",
    "HINDHEDE": "Hindhede Nature Park",
    "HORTPARK": "HortPark",
    "ONE-NORTH PARK": "one-north Park",
    "THE FOOTHILLS FORT CANNING PARK": "Fort Canning Park",
    "RAIL CORRIDOR": "Rail Corridor",
    "SUNGEI BULOH WETLAND RESERVE": "Sungei Buloh Wetland Reserve",
    "GARDENS BY THE BAY EAST": "Gardens by the Bay East",
    "GARDENS BY THE BAY": "Gardens by the Bay",
    "LOWER PEIRCE RESERVOIR PARK & BOARDWALK": "Lower Peirce Reservoir Park",
    "LOWER SELETAR RES PARK 1": "Lower Seletar Reservoir Park",
    "KRANJI MARSHES": "Kranji Marshes",
}


def park_name(p):
    name = re.sub(r"\bPK\b", "PARK", (p or "").upper().strip())
    if name.startswith("EAST COAST PARK AREA "):
        return "East Coast Park"
    if name.startswith("BISHAN-ANG MO KIO PARK"):
        return "Bishan–Ang Mo Kio Park"
    if name.startswith("SBG LC "):
        return "Singapore Botanic Gardens"
    if name.startswith("ANG MO KIO LINEAR PARK"):
        return "Ang Mo Kio Linear Park"
    if name.startswith("BIDADARI PARK"):
        return "Bidadari Park"
    if name in aliases:
        return aliases[name]
    if re.search(
        r"INTERIM| - | / |@|\(|\d|:|\b(HDB|URA|PUB|SLA|AVE|RD|DR|RES|JLN)\b", name
    ):
        return
    if re.fullmatch(
        r"[A-Z -]{3,}( PARK| GARDEN| TOWN GARDEN| NATURE RESERVE)( EAST| WEST| NORTH| SOUTH)?",
        name,
    ):
        return name.title()


def inventory(folder):
    trails = []
    track_names = []
    for typ, coords, props in raw(folder / "public_tracks.geojson"):
        if (
            props["ALLOW_WALKING"] != "Y"
            or props["PARK_TYPE"] != "Park"
            or props["TYPE"] not in ("Footpath", "Boardwalk/Trail")
        ):
            continue
        name = park_name(props["PARK"])
        if not name:
            continue
        for pts in ([coords] if typ == "LineString" else coords):
            if len(pts) < 2:
                continue
            trails.append(sh.LineString(project(pts)))
            track_names.append(name)
    # Match planning polygons by named length on the inside. Isolated bits
    # of path crossing an unrelated plot should not give it a park name.
    index = sh.STRtree(trails)
    parks = defaultdict(list)

    def match(g, name=None):
        if g.is_empty or g.area < 850:
            return
        votes = Counter()
        hits = index.query(g, predicate="intersects")
        for i, length in zip(
            hits, sh.length(sh.intersection(index.geometries[hits], g))
        ):
            votes[track_names[i]] += length
        if not votes:
            return
        first, score = votes.most_common(1)[0]
        if name is not None and first != name:
            return
        if score < min(140, max(38, math.sqrt(g.area) * 0.57)) or score < 0.69 * sum(
            votes.values()
        ):
            return
        parks[first].append(g)

    for t, c, p in raw(folder / "mp25_parks.geojson"):
        if p["PRP_STATUS"] == "PERMANENT":
            for g in polys(t, c):
                match(g)
    for t, c, p in raw(folder / "nparks_reserves.geojson"):
        name = park_name(p["NAME"])
        if name:
            for g in polys(t, c):
                match(g, name)
    groups = defaultdict(list)
    for n, line in zip(track_names, trails):
        groups[n].append(line)
    return {n: sh.union_all(areas) for n, areas in sorted(parks.items())}, groups


def candidates():
    # See build_crumbs.py and src/crumbs.ts. The widest groups have
    # already cleared road edges, buildings, water and fixed furniture.
    alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    ids = {c: i for i, c in enumerate(alpha)}
    points = []
    for pack in sorted((root / "crumbs").glob("*.bin")):
        for tile, cells in read("crumbs/" + pack.stem).items():
            ix, iz = map(int, tile.split("_"))
            for cell, st in cells.items():
                x = ix * 2048 + (int(cell) % 32) * 64
                z = iz * 2048 + (int(cell) // 32) * 64
                for i in range(0, len(st), 5):
                    if (ids[st[i + 4]] >> 1) != 20:
                        continue
                    n = sum(ids[c] << (j * 6) for j, c in enumerate(st[i : i + 5]))
                    points.append(
                        [
                            x + (n & 511) / 8,
                            z + ((n >> 9) & 511) / 8,
                            ((n >> 18) & 15) * math.pi / 16,
                        ]
                    )
    return np.asarray(points)


def coords(r):
    # Points in game metres. A closing point would be repeated.
    return np.rint(np.asarray(r.coords)[:-1]).astype(int).ravel().tolist()


def outline(g):
    parts = []
    for p in pieces(sh.set_precision(g.simplify(1.9, preserve_topology=True), 1)):
        if p.area > 200:
            parts.append(
                [coords(p.exterior)]
                + [coords(r) for r in p.interiors if sh.Polygon(r).area > 16]
            )
    return parts


def choose(g, lines, points, tree):
    active = tree.query(g, predicate="contains")
    if not len(active):
        return []
    paved = sh.STRtree(lines)
    near = paved.query_nearest(
        tree.geometries[active], max_distance=2.5, all_matches=False
    )[0]
    if not len(near):
        return []
    # Aim down an uninterrupted section with a few wide groups
    # ahead. The approach is short and stays on the mapped path.
    here = points[active[near]]
    a = np.repeat(here, 2, axis=0)
    a[1::2, 2] += math.pi
    unit = np.column_stack([np.cos(a[:, 2]), np.sin(a[:, 2])])
    start = a[:, :2] - 1.76 * unit
    inside = sh.contains_xy(g, start[:, 0], start[:, 1])

    def gaps(offset):
        ob = sh.points(start + unit * offset)
        match, dist = paved.query_nearest(ob, all_matches=False, return_distance=True)
        return dist[np.argsort(match[0])]

    err = gaps(0) + gaps(3.3) + 0.33 * gaps(6)
    room = sh.distance(sh.points(start), g.boundary)
    centre = np.array(g.centroid.coords[0])
    weight = (
        np.minimum(1, room * 0.08)
        - np.minimum(1, np.linalg.norm(start - centre, axis=1) * 0.001)
        - 1.9 * err
    )
    ahead, other = tree.query(sh.points(start), predicate="dwithin", distance=17)
    delta = points[other, :2] - start[ahead]
    u = unit[ahead]
    along = (delta * u).sum(axis=1)
    side = np.abs(delta[:, 0] * u[:, 1] - delta[:, 1] * u[:, 0])
    gain = (
        (along > 2.6) * (along < 16) * (17 - along) / 13 * np.exp(-((side / 0.47) ** 2))
    )
    weight += np.bincount(ahead, gain * 3, minlength=len(weight))
    weight[~inside] = -np.inf
    rank = np.argsort(-weight, kind="stable")
    selected = []
    for k in rank:
        if not np.isfinite(weight[k]):
            break
        pos = [round(float(v), 3) for v in start[k]]
        yaw = round((a[k, 2] + math.pi * 0.5) % (2 * math.pi), 5)
        selected.append([*pos, yaw])
        if len(selected) == 16:
            break
    return selected


def generate(args):
    areas, tracks = inventory(args.folder)
    points = candidates()
    tree = sh.STRtree(sh.points(points[:, :2]))
    data = []
    pins = {}
    # Prefer the smaller area where planning boundaries overlap.
    for name, g in sorted(areas.items(), key=lambda entry: entry[1].area):
        parts = outline(g)
        if not parts:
            continue
        options = choose(g, tracks[name], points, tree)
        pins[name] = options
        pin = options[0] if options else []
        data.append([name, pin, parts])
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    target = src / "parks.json"
    if args.check:
        if target.read_text() != text:
            raise SystemExit("parks.json is out of date")
    else:
        target.write_text(text)
    if args.options:
        args.options.write_text(json.dumps(pins))
    print(
        len(data),
        "park names,",
        sum(bool(r[1]) for r in data),
        "visits,",
        len(text.encode()),
        "bytes",
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("--check", action="store_true")
    p.add_argument("--options", type=Path)
    generate(p.parse_args())
