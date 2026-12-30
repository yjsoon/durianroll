"""Derive through lanes on wide one-way roads using LTA paint and kerbs.

Run after build_bays.py. See TRANSPORT.txt for assumptions. Requires
Shapely 2.1 or later and NumPy. No stop timings or item IDs are changed.
"""

from pathlib import Path
from functools import lru_cache
from collections import Counter
import json, gzip, math, sys
import numpy as np
import shapely as sh

root = Path(__file__).parent


def read(name):
    return json.loads(gzip.decompress((root / (name + ".bin")).read_bytes()))


def coords(v):
    return list(zip(v[::2], v[1::2]))


net = read("life")
roads = net["roads"]
out = {}
counts = Counter()


@lru_cache(12)
def survey(i, j):
    key = "streets/" + str(i) + "_" + str(j)
    data = read(key) if (root / (key + ".bin")).exists() else {}
    edges = []
    paint = []
    for kind in ["kerb", "foot", "rail"]:
        for p in data.get(kind, []):
            if len(p) >= 4:
                edges.append(sh.LineString(coords(p)))
    for c, *p in data.get("lane", []):
        if len(p) < 4 or c not in [
            "B",
            "B1",
            "C",
            "A",
            "F",
            "A1",
            "Q1",
            "Q2",
            "L",
            "G",
            "I",
            "N",
            "A3",
            "M",
        ]:
            continue
        paint.append(sh.LineString(coords(p)))
    buildings = (
        [sh.Polygon(coords(p)) for *_, p, b in read(str(i) + "_" + str(j))["b"]]
        if (root / (str(i) + "_" + str(j) + ".bin")).exists()
        else []
    )
    return sh.STRtree(edges + buildings), sh.STRtree(paint)


def near(flat, w=21):
    x, z = flat[::2], flat[1::2]
    for i in range(
        math.floor((min(x) - w) / 2048), math.floor((max(x) + w) / 2048) + 1
    ):
        for j in range(
            math.floor((min(z) - w) / 2048), math.floor((max(z) + w) / 2048) + 1
        ):
            yield survey(i, j)


def samples(axis):
    step = np.linspace(2, axis.length - 2, int(axis.length / 8) + 1)
    nxt = sh.get_coordinates(sh.line_interpolate_point(axis, step + 1.5))
    prev = sh.get_coordinates(sh.line_interpolate_point(axis, step - 1.5))
    tangents = nxt - prev
    v = tangents / np.linalg.norm(tangents, axis=1)[:, None]
    return step, (nxt + prev) * 0.5, np.column_stack((-v[:, 1], v[:, 0]))


def group_intersections(axis, flat, w):
    step, orig, lateral = samples(axis)
    crosses = sh.linestrings(
        np.stack(
            (orig - lateral * (w / 2 + 0.6), orig + lateral * (w / 2 + 0.6)), axis=1
        )
    )
    offsets = [[] for _ in step]
    for _, paint in near(flat):
        rows, shapes = paint.query(crosses, predicate="intersects")
        if not len(rows):
            continue
        hits = sh.intersection(crosses[rows], paint.geometries[shapes])
        xy, idx = sh.get_coordinates(hits, return_index=True)
        stations = rows[idx]
        projections = np.sum((xy - orig[stations]) * lateral[stations], axis=1)
        for r, s in zip(stations, projections):
            offsets[r].append(float(s))
    # Only use pairs of actual marking lines enclosing a car-sized lane.
    options = []
    for a in offsets:
        merged = []
        for p in sorted(a):
            if not merged or p - merged[-1] > 0.68:
                merged.append(p)
        options.append(
            [0.5 * (x + y) for x, y in zip(merged, merged[1:]) if 2.65 <= y - x <= 4.12]
        )
    return step, orig, lateral, options


def derive(i):
    name, w, ow, flat, stops = roads[i]
    if not ow or not 9.9 <= w <= 23.8:
        return
    axis = sh.LineString(coords(flat))
    if axis.length < 125 or not axis.is_simple:
        return
    step, orig, normal, opts = group_intersections(axis, flat, w)
    if sum(len(a) for a in opts) < len(step) * 0.93:
        return
    limit = w * 0.5 - 1.46
    x0 = max(-limit, -w * 0.5 + 1.79)
    buspath = None
    if stops:
        # Keep through lanes clear of each bus and its swept path as it
        # lines up with the kerb. Route-specific timing stays in motion.ts.
        bs = np.full_like(step, x0)
        for f, code, *_ in stops:
            dest = net["bays"].get(code, x0)
            blend = np.clip((52 - np.abs(step - f)) / 27, 0, 1)
            bs += max(dest - x0, 0) * blend
        buspath = sh.LineString(orig + normal * bs[:, None])
        x0 += 3.14
    # Roads can widen or turn across the middle of a tile. Trace a
    # continuous family of offsets, without crossing a painted divider.
    paths = []
    guesses = np.arange(-w / 2 + 1.7, w / 2, 3.4)
    for seed in guesses:
        if seed < x0 - 0.1 or seed > limit:
            continue
        expected = seed
        points = []
        for f, vals in zip(step, opts):
            p = min(vals, key=lambda x: abs(x - expected), default=None)
            if p is None or abs(p - expected) > 1.55:
                continue
            points.append((f, p))
            expected = 0.6 * p + 0.4 * expected
        if len(points) < len(step) * 0.44:
            continue
        at, pos = np.asarray(points).T
        if max(np.diff(at), default=0) > axis.length * 0.52:
            continue
        # Fill junctions and soften changes over several car lengths.
        dx = np.clip(np.interp(step, at, pos), x0, limit)
        dx = np.convolve(
            np.pad(dx, 2, mode="edge"), [0.075, 0.25, 0.35, 0.25, 0.075], mode="valid"
        )
        if paths:
            # Widen a narrow pinch on a bend by a few cm provided the
            # final path still matches the painted lane and road envelope.
            keep = paths[-1][0] + 2.84
            if np.max(keep - dx) > 0.57 or np.max(keep) > limit:
                continue
            dx = np.maximum(dx, keep)
        if stops and np.min(dx) < x0 - 0.01:
            continue
        if np.max(abs(np.diff(dx))) > 0.83:
            continue
        miss = sum(
            min([abs(p - v) for v in vals] or [100]) < 0.65 for p, vals in zip(dx, opts)
        )
        if miss < len(step) * 0.33:
            continue
        path = np.round(orig + normal * dx[:, None], 2)
        # Rounded centreline through junctions and at curved sections.
        path[1:-1] = np.round((path[:-2] + 4 * path[1:-1] + path[2:]) / 6, 2)
        route = sh.LineString(path).simplify(0.09)
        if not route.is_simple:
            continue
        c = sh.get_coordinates(route)
        dirs = np.diff(c, axis=0)
        dirs /= np.linalg.norm(dirs, axis=1)[:, None]
        if np.min((dirs[1:] * dirs[:-1]).sum(axis=1), initial=1) < 0.956:
            continue
        if any(
            len(a.query(route, predicate="dwithin", distance=1.36))
            for a, _ in near(flat)
        ):
            continue
        if buspath is not None and route.distance(buspath) < 2.82:
            continue
        if any(sh.distance(route, last) < 2.71 for _, last in paths):
            continue
        if not sh.covers(axis.buffer(w * 0.5 - 1.25, quad_segs=4), route):
            continue
        paths.append([dx, route])
    if len(paths) >= 2:
        out[i] = [sh.get_coordinates(p).flatten().tolist() for dx, p in paths]
        counts[len(paths)] += 1
        if name == "Shenton Way":
            print(name, i, len(paths), flush=True)


for i in sorted(
    range(len(roads)), key=lambda i: tuple(int(f // 2048) for f in roads[i][3][:2])
):
    derive(i)
out = dict(sorted(out.items()))
print(
    "Managed roads",
    len(out),
    "paths",
    sum(len(p) for p in out.values()),
    counts,
    flush=True,
)
assert (
    len(out) > 100 and len(out[8183]) >= 3
), "Check updated survey or path ordering before publishing"
if len(sys.argv) > 1:
    Path(sys.argv[1]).write_text(json.dumps(out, separators=(",", ":")) + "\n")
else:
    payload = root.parent.parent / "src" / "lanes.json"
    payload.write_text(json.dumps(out, separators=(",", ":")) + "\n")
