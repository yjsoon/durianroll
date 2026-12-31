"""Infer ordinary lane dividers only on long, unpainted one-way stretches.

Run after build_paint_mask.py and build_junctions.py with Python 3.10+,
NumPy and Shapely 2.1+. See streets/CREDITS.txt and streets/README.txt.
"""
import argparse
from collections import Counter, defaultdict
import gzip
import json
import math
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.ops import substring

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"
target = src / "lane-gaps.json"


def read(key):
    with gzip.open(root / (key + ".bin")) as f:
        return json.load(f)


def xy(p):
    return np.asarray(p).reshape(-1, 2)


def line(p):
    return sh.LineString(xy(p))


def survey():
    paint, edges, approaches, asphalt = [], [], [], []
    masks = json.loads((src / "paint-mask.json").read_text())
    tiles = {p.stem for p in (root / "streets").glob("*.bin")}
    for key in sorted(tiles):
        data = read("streets/" + key)
        mask = masks.get(key, {})
        for i, (_, *points) in enumerate(data["lane"]):
            for p in mask.get("lane", {}).get(str(i), [points]):
                paint.append(line(p))
        for i, (u, v, *_) in enumerate(data["arrow"]):
            if i not in mask.get("arrow", []):
                paint.append(sh.Point(u, v))
        for layer in ("kerb", "foot", "rail"):
            edges.extend(line(p) for p in data[layer] if len(p) > 3)
        approaches.extend(line(p) for p in data["cross"] if len(p) > 3)
        for p, *holes in data["rd"]:
            asphalt.append(sh.Polygon(xy(p), [xy(h) for h in holes]))

    ways = json.loads((src / "wayfinding.json").read_text())
    for layer in [ways["lights"], ways["words"], read("junctions")["poles"]]:
        for rows in layer.values():
            approaches.extend(sh.Point(x, z) for x, z, *_ in rows)
    names, roads, widths = [], [], []
    for key in read("overview")["chunks"]:
        data = read(key)
        approaches.extend(sh.Point(x, z) for x, z, *_ in data.get("paint", []))
        for w, name, p in data["r"]:
            if len(p) >= 4:
                widths.append(w)
                names.append(name)
                roads.append(line(p))
    network = read("expressways")
    fast = [sh.LineString(xy(row["line"]) / 10) for row in network["routes"] + network["elevated"]]
    fast.extend(sh.LineString(xy(row[6]) / 10) for row in network["connectors"])
    life = read("life")
    stops = sh.STRtree([sh.Point(x, z) for x, z, *_ in life["stops"]])
    return (
        sh.STRtree(roads), np.asarray(names, dtype=object), np.asarray(widths),
        tiles, life["roads"], sh.STRtree(paint), sh.STRtree(edges),
        sh.STRtree(approaches), sh.STRtree(asphalt), sh.STRtree(fast), stops,
    )


def build():
    streets, names, widths, tiles, roads, paint, edges, approaches, asphalt, express, stops = survey()
    lanes = json.loads((src / "lanes.json").read_text())
    network = sh.STRtree([line(road[3]) for road in roads])
    out = defaultdict(list)
    lengths = Counter()
    for idx, (name, width, one, _, calls) in enumerate(roads):
        if not one or width not in (6.8, 10.2, 13.6, 17) or str(idx) in lanes:
            continue
        if any(tag in name.lower() for tag in ("underpass", "basement", "tunnel", "flyover", "viaduct")):
            continue
        path = network.geometries[idx]
        if path.length < 100:
            continue
        # At least 20 m clear of route ends. Stop offsets are measured
        # along the axis. Also protect nearby stops serving other roads.
        at = np.arange(20, path.length - 20, 3)
        points = sh.line_interpolate_point(path, at)
        usable = np.ones(len(points), dtype=bool)
        for where, *_ in calls:
            usable[np.abs(at - where) < 60] = False
        for tree, clearance in [
            (paint, width / 2 + 8), (stops, 60), (approaches, 26),
            (express, 32), (edges, width / 2 - 0.5),
        ]:
            ids = np.flatnonzero(usable)
            if not len(ids):
                break
            i, _ = tree.query(points[ids], predicate="dwithin", distance=clearance)
            usable[ids[i]] = False
        if not usable.any():
            continue
        i, j = network.query(points, predicate="dwithin", distance=width / 2 + 7)
        usable[i[j != idx]] = False
        # The traffic network excludes many driveways and short side
        # streets. Respect those too, including unnamed shared entrances.
        ids = np.flatnonzero(usable)
        i, j = streets.query(points[ids], predicate="dwithin", distance=width / 2 + 2.5)
        usable[ids[i[(names[j] != name) | (widths[j] != width)]]] = False
        nearest = streets.nearest(points[ids])
        usable[ids[(names[nearest] != name) | (widths[nearest] != width)]] = False
        # First reject probes where asphalt is missing, then verify
        # the complete footprint of each resulting dash line below.
        ids = np.flatnonzero(usable)
        i, _ = asphalt.query(points[ids], predicate="covered_by")
        usable[ids] = False
        usable[ids[i]] = True
        for left, right in np.flatnonzero(np.diff(usable, prepend=False, append=False)).reshape(-1, 2):
            lo, hi = at[left], at[right - 1]
            if hi - lo < 44:
                continue
            lane_count = round(width / 3.4)
            axis = substring(path, lo, hi)
            mids = []
            for i in range(1, lane_count):
                offset = width * (i / lane_count - 0.5)
                p = sh.offset_curve(axis, offset, join_style="mitre") if offset else axis
                if p.is_empty or p.geom_type != "LineString" or p.length < 0.87 * axis.length:
                    break
                mids.append(line(sh.get_coordinates(p).round(1)))
            if len(mids) != lane_count - 1:
                continue
            band = sh.buffer(sh.MultiLineString(mids), 0.4)
            if any(tree.query(band, predicate="dwithin", distance=d).size for tree, d in [
                (paint, 6), (edges, 1), (approaches, 18), (stops, 52), (express, 24),
            ]):
                continue
            nearby = streets.query(band, predicate="dwithin", distance=6)
            if np.any(names[nearby] != name) or np.any(widths[nearby] != width):
                continue
            pavement = sh.union_all(asphalt.geometries[asphalt.query(band)])
            if not sh.covers(pavement, band):
                continue
            # Keep dividers in the existing small paint cells. A 120 m
            # cut is an exact multiple of the six metre dash pattern.
            by_cell = defaultdict(list)
            for p in mids:
                for distance in range(0, math.ceil(p.length - 0.15), 120):
                    piece = substring(p, distance, distance + 120)
                    x, z = piece.interpolate(0.5, normalized=True).coords[0]
                    key = f"{math.floor(x / 2048)}_{math.floor(z / 2048)}"
                    by_cell[key].append(sh.get_coordinates(piece).round(1).ravel().tolist())
            if not by_cell.keys() <= tiles:
                continue
            for key, parts in by_cell.items():
                out[key].extend(parts)
            lengths[name] += int(hi - lo)
    # Test the actual rounded submissions, including cuts on tile
    # boundaries. These invariants also run in --check mode.
    final = np.asarray([line(p) for paths in out.values() for p in paths])
    assert np.all((sh.length(final) > 0) & (sh.length(final) < 120.2))
    for tree, d in [(paint, 6), (edges, 1), (approaches, 18), (stops, 52), (express, 24)]:
        assert not tree.query(final, predicate="dwithin", distance=d).size
    for segment in final:
        band = sh.buffer(segment, 0.2)
        assert sh.covers(sh.union_all(asphalt.geometries[asphalt.query(band)]), band)
    print(
        sum(map(len, out.values())), "fragments,", len(out), "tiles,",
        len(lengths), "roads,", sum(lengths.values()), "metres",
    )
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = json.dumps(build(), separators=(",", ":")) + "\n"
    if args.check:
        if data != target.read_text():
            raise SystemExit("Regenerate src/lane-gaps.json")
    else:
        target.write_text(data)
