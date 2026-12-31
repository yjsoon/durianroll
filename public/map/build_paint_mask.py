"""Keep lane paint and arrows on the visible road surface.

Run after the base, street, grounds and expressway layers and ecolinks.json.
Requires Python 3.10+, NumPy and Shapely 2.1+. See streets/CREDITS.txt.
"""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.ops import substring

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"
target = src / "paint-mask.json"
streets = sorted((root / "streets").glob("*.bin"))


def read(path):
    with gzip.open(path) as f:
        return json.load(f)


def xy(p):
    return np.asarray(p).reshape(-1, 2)


def surfaces():
    # Build island-wide indices. Roads and kerbs may be stored on either
    # side of a tile edge, even for a short mark wholly inside one tile.
    edges, paving, lines, widths = [], [], [], []
    for key in read(root / "overview.bin")["chunks"]:
        for width, _, p in read(root / (key + ".bin"))["r"]:
            if len(p) >= 4:
                lines.append(sh.LineString(xy(p)))
                widths.append(width * 0.5)
    for file in streets:
        tile = read(file)
        for layer in ("kerb", "rail", "cross"):
            edges.extend(sh.LineString(xy(p)) for p in tile[layer] if len(p) >= 4)
        for p, *holes in tile["rd"]:
            paving.append(sh.Polygon(xy(p), [xy(r) for r in holes]))

    # Respect parking bays and cycle paths, including the loop ramps
    # beside the AYE. Their white lines can be far from a motor road.
    for key in json.loads((src / "grounds.json").read_text()):
        base = np.array([int(v) for v in key.split("_")]) * 2048
        tile = read(root / "grounds" / (key + ".bin"))
        for k, p, *holes in tile.get("p", []):
            if k == 6:
                paving.append(sh.Polygon(xy(p) / 10 + base, [xy(h) / 10 + base for h in holes]))
        for k, width, *p in tile.get("w", []):
            if k in (1, 2):
                lines.append(sh.LineString(xy(p) / 10 + base))
                widths.append(width * 0.05)

    # Allow a wide margin near roads rendered with separate geometry.
    network = read(root / "expressways.bin")
    fast = [sh.LineString(xy(row["line"]) / 10) for row in network["routes"] + network["elevated"]]
    fast.extend(sh.LineString(xy(row[6]) / 10) for row in network["connectors"])
    links = json.loads((src / "ecolinks.json").read_text())["links"]
    fast.extend(sh.LineString(xy(row["path"])) for row in links)

    kerb, road = sh.STRtree(edges), sh.STRtree(lines)
    widths = np.asarray(widths)
    asphalt, express = sh.STRtree(paving), sh.STRtree(fast)

    def isolated(geometry, margin):
        # Most probes hit a kerb. Filter them before the more expensive
        # width-aware and polygon queries.
        mask = np.ones(len(geometry), dtype=bool)
        i, _ = kerb.query(geometry, predicate="dwithin", distance=margin)
        mask[i] = False
        ids = np.flatnonzero(mask)
        i, j = road.query(geometry[ids], predicate="dwithin", distance=margin + widths.max())
        hit = sh.distance(geometry[ids[i]], road.geometries[j]) <= widths[j] + margin
        mask[ids[i[hit]]] = False
        for tree, distance in [(asphalt, margin), (express, 32)]:
            ids = np.flatnonzero(mask)
            i, _ = tree.query(geometry[ids], predicate="dwithin", distance=distance)
            mask[ids[i]] = False
        return mask

    return isolated


def portions(line, isolated):
    # Trim only excursions reaching 10 m from every known road feature.
    # Keep a 2 m allowance around the remaining road for width errors.
    at = np.linspace(0, line.length, 1 + int(np.ceil(line.length * 4)))
    samples = sh.line_interpolate_point(line, at)
    loose = isolated(samples, 2)
    deep = isolated(samples, 10)
    keep = np.ones(len(at), bool)
    for i, j in np.flatnonzero(np.diff(loose, prepend=False, append=False)).reshape(-1, 2):
        if deep[i:j].any():
            keep[i:j] = False
    if keep.all():
        return None
    result = []
    for i, j in np.flatnonzero(np.diff(keep, prepend=False, append=False)).reshape(-1, 2):
        if at[j - 1] > at[i]:
            part = substring(line, at[i], at[j - 1])
            result.append(sh.get_coordinates(part).round(2).ravel().tolist())
    return result


def build():
    isolated = surfaces()
    edits = {}
    for file in streets:
        tile = read(file)
        lane, arrow = {}, []
        n = len(tile["lane"])
        paths = [sh.LineString(xy(row[1:])) for row in tile["lane"]]
        paths.extend(sh.Point(x, z) for x, z, *_ in tile["arrow"])
        if not paths:
            continue
        points, group = sh.get_coordinates(sh.segmentize(paths, 8), return_index=True)
        candidates = np.unique(group[isolated(sh.points(points), 10)])
        whole = isolated(np.asarray(paths)[candidates], 10)
        for i, gone in zip(candidates.tolist(), whole):
            if i >= n:
                arrow.append(i - n)
            elif gone:
                lane[i] = []
            else:
                parts = portions(paths[i], isolated)
                if parts is not None:
                    lane[i] = parts
        # Seven A4 rows in Tampines trace a 1,299 x 580 m rectangle
        # around multiple blocks. These are not pedestrian crossings.
        if file.stem == "5_-4":
            for i, row in enumerate(tile["lane"]):
                if row[0] == "A4" and paths[i].length > 250:
                    lane[i] = []
        if lane or arrow:
            edits[file.stem] = {"lane": lane, "arrow": arrow}
    return edits


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    edits = build()
    data = json.dumps(edits, separators=(",", ":")) + "\n"
    lanes = [p for tile in edits.values() for p in tile["lane"].values()]
    print(
        f"{len(edits)} tiles, {lanes.count([])} omitted lanes, {sum(map(bool, lanes))} trimmed,",
        sum(len(tile["arrow"]) for tile in edits.values()), "omitted arrows",
    )
    if args.check:
        if data != target.read_text():
            raise SystemExit("Regenerate src/paint-mask.json")
    else:
        target.write_text(data)
