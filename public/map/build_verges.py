"""Make a close-range layer of roadside trees for the 10 expressways
and the three wildlife crossings. See VERGES.txt for sources and limitations.
python -B public/map/build_verges.py path/to/fly-around-sg
Requires NumPy, Shapely >= 2.1. See public/map/CREDITS.txt.
"""

import gzip
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as sh

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"
reach = 186


def read(k):
    with gzip.open(root / (k + ".bin")) as f:
        return json.load(f)


def layer(k):
    return json.loads((src / (k + ".json")).read_text())


def pairs(flat):
    return np.asarray(flat, float).reshape(-1, 2)


def streets():
    roads = read("expressways")
    reserve = layer("ecolinks")
    close = []
    obstacles, distances = [], []

    def spans(flat, sections, primary):
        line = pairs(flat) / 10
        for i, (start, grade, lanes, *_) in enumerate(sections):
            end = sections[i + 1][0] if i + 1 < len(sections) else len(line) - 1
            seg = sh.LineString(line[start : end + 1])
            obstacles.append(seg)
            distances.append(max(2.53, lanes * 1.7 + 0.38) + 4.75)
            if primary and grade >= 0:
                close.append(seg)

    for group in ("routes", "elevated"):
        for r in roads[group]:
            spans(r["line"], r["spans"], group == "routes")
    for r in roads["connectors"]:
        spans(r[6], r[7], False)
    for name, w, _, line, *_rest in read("life")["roads"]:
        p = sh.LineString(pairs(line))
        if name in {"Mandai Lake Road", "Bidadari Park Drive"}:
            close.append(p)
        obstacles.append(p)
        distances.append(w * 0.5 + 2.1)
    for deck in reserve["decks"]:
        for outline in deck["banks"]:
            obstacles.append(sh.Polygon(outline))
            distances.append(1.75)
    for row in reserve["links"]:
        p = sh.LineString(pairs(row["path"]))
        obstacles.append(p)
        distances.append(row["lanes"] * 1.7 + 3)
        close.append(p)
    for x, z, u, v, _ in layer("erp"):
        obstacles.append(sh.LineString([[x, z], [u, v]]))
        distances.append(6)
    for _, _, _, _, _, _, _, outline, *_ in (
        layer("footbridges") + layer("wayfinding")["bridges"]
    ):
        obstacles.append(sh.Polygon(outline))
        distances.append(4.75)
    rails = layer("mrt")
    for row in rails["lines"]:
        pts = np.array(row["points"]).reshape(-1, 4)[:, :2] / 10
        if len(pts) > 1:
            obstacles.append(sh.LineString(pts))
            distances.append(8.45)
    for _, x, z, yaw, width in rails["platforms"]:
        a = np.array([x, z]) / 10
        offset = 74 * np.array([np.cos(yaw / 10000), -np.sin(yaw / 10000)])
        obstacles.append(sh.LineString([a - offset, a + offset]))
        distances.append(width * 0.5 + 6)
    for x, z, *_ in layer("heritage"):
        obstacles.append(sh.Point(x, z))
        distances.append(9)
    return sh.STRtree(close), obstacles, distances


def samples(raw, roads):
    a = []
    tiles = 0
    for i, j, *_ in json.loads((raw / "index.json").read_text())["tiles"]:
        x, z = 512 * i, 512 * j
        bbox = sh.box(x, z, x + 512, z + 512)
        if not len(roads.query(bbox, predicate="dwithin", distance=reach)):
            continue
        with gzip.open(raw / "t" / f"{i}_{j}.gz") as f:
            tile = json.load(f)
        # t0 excludes procedural estate plantings added after canopy inference.
        rows = np.array(tile.get("t", [])[: tile.get("t0")], int).reshape(-1, 5)
        if len(rows) == 0:
            continue
        rows[:, 0] += x * 10
        rows[:, 1] += z * 10
        rows[:, :3] = np.rint(rows[:, :3] / 10)
        p = sh.points(rows[:, :2])
        mask = np.zeros(len(rows), bool)
        # Keep dense cover in forest. Use a shorter draw distance in town.
        near = roads.query(
            p, predicate="dwithin", distance=np.where(rows[:, 4] >= 7, reach, 112)
        )[0]
        mask[near] = True
        rows = rows[mask & (rows[:, 2] >= 4)]
        a.append(rows)
        tiles += 1
    rows = np.concatenate(a)
    print("Source", tiles, "tiles", len(rows), "candidates", flush=True)
    return rows


def clear(rows, geometries, radii):
    if not len(geometries):
        return rows
    points = sh.STRtree(sh.points(rows[:, :2]))
    mask = np.ones(len(rows), bool)
    # Do not create a buffer polygon per line segment. Use the source
    # width of each feature and reject candidates on both sides.
    for start in range(0, len(geometries), 20000):
        hits = points.query(
            geometries[start : start + 20000],
            predicate="dwithin",
            distance=radii[start : start + 20000],
        )
        mask[hits[1]] = False
    return rows[mask]


def free_space(rows, roads=None):
    chunks = set(read("overview")["chunks"])
    survey = set(json.loads((root / "streets/index.json").read_text()))
    # Limit decoding of the heavy survey layer to relevant tiles.
    points = sh.STRtree(sh.points(rows[:, :2]))
    keep = np.ones(len(rows), bool)
    for key in sorted(chunks | survey):
        x, z = (2048 * int(i) for i in key.split("_"))
        if roads is not None and not len(
            roads.query(
                sh.box(x, z, x + 2048, z + 2048),
                predicate="dwithin",
                distance=reach + 55,
            )
        ):
            continue
        obs, r = [], []

        def add(p, dist, obs=obs, r=r):
            obs.append(p)
            r.append(dist)

        if key in chunks:
            tile = read(key)
            for x, z, h in tile.get("t", []):
                add(sh.Point(x, z), min(6, 3.7 + h * 0.1))
            for w, _, line in tile.get("r", []):
                add(sh.LineString(pairs(line)), w * 0.5 + 1.75)
            for _, _, _, flat, _ in tile.get("b", []):
                add(sh.Polygon(pairs(flat)), 3.1)
            for kind, flat, *_ in tile.get("a", []):
                if kind == "water" and len(flat) >= 6:
                    add(sh.Polygon(pairs(flat)), 1.4)
        if key in survey:
            street = read("streets/" + key)
            if roads is None:
                for line in street["foot"]:
                    add(sh.LineString(pairs(line)), 3.5)
            for flat, *holes in street["rd"]:
                add(sh.Polygon(pairs(flat), [pairs(h) for h in holes]), 1.3)
        if obs:
            keep[points.query(obs, predicate="dwithin", distance=r)[1]] = False
    return rows[keep]


def thin(rows):
    # Taller samples get precedence. A minimum gap keeps trunks distinct,
    # even at seams. Crown overlaps are expected in continuous forest.
    field = defaultdict(list)
    for x, z, h, width, kind in rows[np.argsort(-rows[:, 2], kind="stable")]:
        i, j = x // 9, z // 9
        dense = kind >= 7
        if any(
            (a - x) ** 2 + (b - z) ** 2 < (22 if dense and s >= 7 else 58)
            for u in (i - 1, i, i + 1)
            for v in (j - 1, j, j + 1)
            for a, b, _, _, s in field.get((u, v), ())
        ):
            continue
        field[i, j].append((int(x), int(z), min(int(h), 27), int(width), int(kind)))
    return sorted(p for group in field.values() for p in group)


if __name__ == "__main__":
    roads, obs, dist = streets()
    rows = samples(Path(sys.argv[1]) / "public/island", roads)
    rows = clear(rows, obs, dist)
    print("After road and railway masks", len(rows), flush=True)
    rows = free_space(rows, roads)
    print("After buildings, kerbs, water and existing trees", len(rows), flush=True)
    trees = thin(rows)
    print("Retained", len(trees), Counter(t[-1] for t in trees), flush=True)
    cells = defaultdict(list)
    for x, z, h, r, k in trees:
        cells[f"{x // 256}_{z // 256}"].extend([x % 256, z % 256, h, r, k])
    data = json.dumps(cells, separators=(",", ":"))
    (root / "greenery.bin").write_bytes(gzip.compress(data.encode(), mtime=0))
