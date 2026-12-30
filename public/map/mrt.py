#!/usr/bin/env python3
"""Rebuild the compact surface MRT layer from the pinned network and map.
See MRT.txt for data attribution, download and usage information. This
script uses only data files, no external mesh or rendering code.
"""

from __future__ import annotations
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import numpy as np
import shapely as sh
from shapely import Point, LineString, Polygon, STRtree

ROOT = Path(__file__).parent
SOURCE_SHA256 = "73d675362f9ac7e68246076c1cb604bf2ae10f0ba3889b72689792f40e6798ef"
# The upper viaduct clears its lower counterpart near Jurong East and
# along the Tanah Merah branch. Other rail elevations are stylised to
# match Durian Roll's flat street layer rather than the survey's ground datum.
FLYOVERS = {"EW0": (10973.1, -5081.2), "EW1": (-12815.2, -5621.7)}


def read(name):
    return json.loads(gzip.decompress((ROOT / (name + ".bin")).read_bytes()))


def pts(ring):
    return list(zip(ring[::2], ring[1::2]))


def proj(x, z):
    # Two local equirectangular frames with different origins and scales.
    return (
        (x / 111288.5 - 0.0362) * 111291.6,
        (z / 110575.5 - 0.0671) * 110574.6,
    )


def loc(v):
    return Point(proj(v["x"], v["z"]))


def rect(x, z, l, w, yaw):
    c, s = math.cos(yaw), math.sin(yaw)
    return Polygon(
        [
            (x + c * u + s * v, z - s * u + c * v)
            for u, v in [
                (-l / 2, -w / 2),
                (-l / 2, w / 2),
                (l / 2, w / 2),
                (l / 2, -w / 2),
            ]
        ]
    )


def dm(n):
    return round(n * 10)


def scan_map():
    # Never plant a pillar in a moving traffic lane or inside a building.
    blks, houses, asphalt, centre, widths = [], {}, [], [], []
    streets = set(json.loads((ROOT / "streets/index.json").read_text()))
    o = read("overview")
    for key in o["chunks"]:
        tile = read(key)
        for h, kind, name, ring, i in tile["b"]:
            geom = Polygon(pts(ring))
            houses[i] = (geom, kind, name, h)
            blks.append(i)
        for width, _, p in tile["r"]:
            centre.append(LineString(pts(p)))
            widths.append(width / 2)
        if key in streets:
            for q in read("streets/" + key)["rd"]:
                asphalt.append(Polygon(pts(q[0]), [pts(r) for r in q[1:]]))
    water = [Polygon(pts(r)) for r in o["water"]]
    asphaltIndex = STRtree(asphalt + water)
    roadIndex = STRtree(centre)
    buildingIndex = STRtree([houses[i][0] for i in blks])
    del asphalt, water

    def buildings(p, r):
        ids = buildingIndex.query(p, predicate="dwithin", distance=r)
        return sorted((houses[blks[i]][0].distance(p), blks[i]) for i in ids)

    def clear(p, r):
        if len(asphaltIndex.query(p, predicate="dwithin", distance=r)):
            return False
        for i in roadIndex.query(p, predicate="dwithin", distance=25 + r):
            if centre[i].distance(p) < widths[i] + r:
                return False
        return True

    def free_posts(seq):
        coords = sh.points(seq)
        clear = np.ones(len(seq), dtype=bool)
        for idx in [asphaltIndex, buildingIndex]:
            clear[idx.query(coords, predicate="dwithin", distance=1.46)[0]] = False
        ids, lines = roadIndex.query(coords, predicate="dwithin", distance=26)
        distance = sh.distance(coords[ids], roadIndex.geometries[lines])
        clear[ids[distance < np.array(widths)[lines] + 1.46]] = False
        return clear

    return houses, buildings, clear, free_posts


def stations(net, houses, buildings, clear):
    sky = read("sky")["sky"]
    deck, entrances, replaced, names = [], [], set(), {}
    halls = []
    # The visual station kit replaces existing outer station roofs rather
    # than leaving the generic city building underneath a second roof.
    for key, s in net["stations"].items():
        if not any(k in ("NS", "EW", "NE", "DT", "CC", "TE") for k in s["lines"]):
            continue
        code = s["codes"][0]
        names[code] = [s["name"], s["codes"]]
        above = [
            p
            for p in s["platforms"]
            if p["line"] in ("NS", "EW") and p["y"] > p["ground"]
        ]
        if not above:
            continue
        p = loc(s)
        yaw = -s["yaw"]
        width = {
            "NS1": 54,
            "EW4": 43,
            "NS16": 38,
            "CG1": 23,
            "NS12": 20,
            "EW22": 20,
        }.get(code, 21)
        deck.append([code, dm(p.x), dm(p.y), round(yaw * 10000), width])
        hall = rect(p.x, p.y, 148, width, yaw)
        halls.append(hall)
        for _, i in buildings(hall, 0):
            geom, kind, title, height = houses[i]
            overlap = geom.intersection(hall).area
            long = max(sky[i][5], sky[i][6])
            if (kind == "transport" and overlap > 700 and long >= 90) or (
                kind == "misc"
                and not title
                and long >= 105
                and height <= 18
                and overlap > 350
            ):
                replaced.add(i)
    # Also exclude the above-ground portions of portals enclosed in
    # shopping centres. Only place an entrance when it can be walked up to.
    gates = []
    for key, s in net["stations"].items():
        code = s["codes"][0]
        if code not in names:
            continue
        elevated = any(a[0] == code for a in deck)
        if elevated and not any(q in ("DT", "CC", "TE") for q in s["lines"]):
            continue
        for e in s["exits"]:
            if e.get("lrt"):
                continue
            p = loc(e)
            candidates = []
            for dist, i in buildings(p, 9):
                g, f, label, h = houses[i]
                if f != "transport" or i in replaced or h > 12 or max(sky[i][5:7]) > 69:
                    continue
                if label and not (
                    s["name"].lower() in label.lower() or "exit" in label.lower()
                ):
                    continue
                candidates.append((dist + i * 1e-10, i))
            # All standalone station portals have surveyed transport roofs.
            # This avoids marking mall doors or internal transfers as stairs.
            if not candidates:
                continue
            block = min(candidates)[1]
            l, b, angle = sky[block][5:8]
            if l < b:
                l, b = b, l
                angle += 90
            yaw = math.radians(angle)
            x, z = sky[block][:2]
            dx, dz = p.x - x, p.y - z
            if dx * math.cos(yaw) - dz * math.sin(yaw) < 0:
                yaw += math.pi
            c, sin = math.cos(yaw), math.sin(yaw)
            colonial = code == "NS26" and e["code"] in ("A", "B")
            length, width = (19.5, 10.2) if colonial else (10.0, 5.5)
            a = min(max((l - length) / 2, 0), abs(dx * c - dz * sin))
            trial = []
            for bpos in [a, max(0, a - 2), max(0, a - 5), 0]:
                trial.append((x + c * bpos, z - sin * bpos))
            trial.append((p.x, p.y))
            # Local +X faces the street. Don't project a long roof onto
            # a bus lane, even if the stair landing overlaps its kerb.
            for mx, mz in trial:
                mx, mz = round(mx, 1), round(mz, 1)
                if math.hypot(mx - p.x, mz - p.y) > 16:
                    continue
                face = rect(mx, mz, length, width, yaw)
                if any(q.intersects(face) for q in gates + halls):
                    continue
                if any(
                    i != block
                    and i not in replaced
                    and houses[i][0].intersection(face).area > 0.55
                    for _, i in buildings(face, 0)
                ):
                    continue
                if not clear(face, 0.3):
                    continue
                replaced.add(block)
                gates.append(face)
                entrances.append([code, e["code"], dm(mx), dm(mz), round(yaw * 10000)])
                break
    return names, deck, entrances, sorted(replaced), gates


# The game flattens hills and cuttings at street level. Ramp lengths
# follow each approach's available separation from kerbs and platforms.
# The short ramps near Bukit Batok, Kembangan and Yio Chu Kang stop at
# elevated portals so traffic can still pass below their mouths.
RAMPS = {
    "EW01": (7.4, 0.041),
    "NS00": (7.4, 0.041),
    "NS04": (7.4, 0.041),
    "EW11": (7.4, 0.041),
    "NS10": (7.4, 0.041),
    "NS14": (7.4, 0.041),
    "CG00": (0.2, 0.083),
    "CG10": (0.2, 0.083),
}
TRIM_START = {"EW02": 1, "EW12": 1, "NS01": 4, "NS11": 4, "NS02": 4, "NS12": 4}
TRIM_END = {"EW01": 1, "EW11": 1}
# Overlapping outlines including several generic roofs drawn directly on
# the mapped railway, e.g. station access structures at Tanah Merah and
# service rooms along the railway east of Jurong East. At those locations
# the procedural railway replaces the generic structure in its entirety.
TRACK_ROOFS = {
    122016,
    122017,
    122018,
    122021,
    122023,
    122024,
    122026,
    100516,
    18901,
    18902,
    16507,
    *range(19245, 19254),
}


def rail_height(label, at, xlen, start, end, last, x, z):
    h = 10.5
    line = label[:3]
    if line in FLYOVERS:
        q = math.dist((x, z), FLYOVERS[line])
        # Level across all four Jurong East berths.
        h += 7.6 * max(0, min(1, (245 - q) / 151))
    if label in ("EW02", "EW12") and x < -20500:
        # Follow the stacked Tuas West Extension over the AYE and the
        # Pioneer Road viaduct. The common flat road datum requires more
        # space here than the estimated depths in the source network.
        # Keep level berths through EW30, EW31 and EW32. See MRT.txt.
        west = -x
        upper = label == "EW02"
        gul = 23.1 if upper else 15.5
        h = float(
            np.interp(
                west,
                [20500, 21110, 21370, 22150, 22500, 24240, 24500],
                [10.5, 17.5, gul, gul, 19.2, 19.2, 15.0],
            )
        )
        # The line turns back east as it descends into Tuas Link.
        if z < -5350:
            h = float(np.interp(-z, [5350, 5900], [15.0, 10.5]))
    base, slope = RAMPS.get(label, (0.2, 0.055))
    if start > 0:
        h = min(h, base + at * slope)
    if end + 1 < last:
        if label in ("EW01", "EW11"):
            base, slope = 0.2, 0.055
        if label in ("NS04", "NS14"):
            base, slope = 0.2, 0.055
        if label in ("NS02", "NS12"):
            slope = 0.066
        h = min(h, base + (xlen - at) * slope)
    return dm(h)


def tracks(net, free_posts, gates):
    lines = []
    posts = []
    source_length = 0
    for line in ["EW", "NS"]:
        for path in net["lines"][line]["paths"]:
            for track, raw in enumerate(path["tracks"]):
                label = path["id"] + str(track)
                points = [proj(q[0], q[1]) for q in raw]
                start = 0
                lengths = np.cumsum(
                    [0] + [math.dist(a, b) for a, b in zip(points, points[1:])]
                )
                # Source coverage type 2 means elevated. Avoid modelling
                # tunnel alignments or depots as structures above streets.
                n = 0
                while start < len(points):
                    if raw[start][3] != 2:
                        start += 1
                        continue
                    end = start
                    while end + 1 < len(points) and raw[end + 1][3] == 2:
                        end += 1
                    if lengths[end] - lengths[start] >= 480:
                        ls = LineString(points[start : end + 1])
                        xlen = ls.length
                        source_length += xlen
                        # Source path vertices are usually 5–15m apart.
                        # Span endpoints keep the curve to sub-metre error.
                        targets = [0]
                        while xlen - targets[-1] > 0.1:
                            a = targets[-1]
                            enddist = min(a + 29, xlen)
                            if xlen - enddist < 8:
                                enddist = xlen
                            while enddist - a >= 12:
                                chord = LineString(
                                    [ls.interpolate(a), ls.interpolate(enddist)]
                                )
                                error = max(
                                    ls.interpolate(a + (enddist - a) * u).distance(
                                        chord
                                    )
                                    for u in (0.25, 0.5, 0.75)
                                )
                                if error < 0.28:
                                    break
                                enddist = a + 0.72 * (enddist - a)
                            targets.append(enddist)
                        route = label + str(n)
                        targets = targets[
                            TRIM_START.get(route, 0) : len(targets)
                            - TRIM_END.get(route, 0)
                        ]
                        flat = []
                        heights = []
                        for at in targets:
                            pt = ls.interpolate(at)
                            x, z = round(pt.x, 1), round(pt.y, 1)
                            heights.append(
                                rail_height(
                                    route,
                                    at - targets[0],
                                    targets[-1] - targets[0],
                                    start,
                                    end,
                                    len(raw),
                                    x,
                                    z,
                                )
                            )
                            flat.append((x, z))
                        skip = 0
                        if label == "CG1":
                            # A single reversible track serves Tanah Merah.
                            # Keep the bound service on the very same span
                            # objects rather than giving it an overlapping deck.
                            shared = next(
                                line for line in lines if line["key"] == "CG00"
                            )
                            branch = shared["points"]
                            skip = next(
                                i
                                for i in range(len(branch) // 4)
                                if branch[4 * i] > 101570
                            )
                            split = next(
                                i for i, (x, z) in enumerate(flat) if x > 10180
                            )
                            flat = [
                                (branch[4 * i] / 10, branch[4 * i + 1] / 10)
                                for i in range(skip + 1)
                            ] + flat[split:]
                            heights = branch[2 : 4 * (skip + 1) : 4] + heights[split:]
                        spans = LineString(flat)
                        stops = []
                        for stop, code in zip(path["stops"][track], path["codes"]):
                            if lengths[start] <= stop <= lengths[end]:
                                nearest = spans.project(
                                    ls.interpolate(stop - lengths[start])
                                )
                                stops.append([dm(nearest), code])
                        if not stops:
                            start = end + 1
                            continue
                        piers = []
                        for i, ((x, z), (u, v)) in enumerate(zip(flat, flat[1:])):
                            if min(heights[i], heights[i + 1]) < 33 or i < skip:
                                continue
                            for ratio in [0.5, 0.25, 0.75, 0.08, 0.92]:
                                posts.append([x + (u - x) * ratio, z + (v - z) * ratio])
                                piers.append((len(posts) - 1, i, dm(ratio * 10)))
                        data = []
                        for i, (x, z) in enumerate(flat):
                            data.extend([dm(x), dm(z), heights[i], 0])
                        lines.append(
                            dict(
                                key=route,
                                stops=stops,
                                points=data,
                                piers=piers,
                                skip=skip,
                                portals=int(start > 0) + 2 * int(end + 1 < len(raw)),
                            )
                        )
                        n += 1
                    start = end + 1
    print("Single-track geometry", round(source_length / 1000, 2), "km")
    valid = free_posts(posts)
    valid[
        STRtree(sh.points(posts)).query(gates, predicate="dwithin", distance=1.46)[1]
    ] = False
    for line in lines:
        last = None
        for idx, i, pos in line.pop("piers"):
            off = i * 4 + 3
            if not valid[idx] or line["points"][off]:
                continue
            if last and math.dist(last, posts[idx]) < 13:
                continue
            line["points"][off] = pos
            last = posts[idx]
    return lines


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("network", type=Path)
    p.add_argument(
        "output", type=Path, nargs="?", default=ROOT.parents[1] / "src/mrt.json"
    )
    args = p.parse_args()
    src = args.network.read_bytes()
    if hashlib.sha256(src).hexdigest() != SOURCE_SHA256:
        raise ValueError("Use the pinned data/network.json listed in MRT.txt")
    net = json.loads(src)
    houses, buildings, clear, free_posts = scan_map()
    stationsByCode, decks, gates, replaced, polys = stations(
        net, houses, buildings, clear
    )
    lines = tracks(net, free_posts, polys)
    replaced = sorted(set(replaced) | TRACK_ROOFS)
    wanted = {e[0] for e in gates} | {d[0] for d in decks}
    titles = {k: v for k, v in stationsByCode.items() if k in wanted}
    data = dict(
        names=titles, platforms=decks, gates=gates, replaced=replaced, lines=lines
    )
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    args.output.write_text(encoded + "\n")
    print(
        "Distinct stations",
        len(titles),
        "platform halls",
        len(decks),
        "gates",
        len(gates),
        "replaced blocks",
        len(replaced),
    )
    print(
        "Tracks",
        len(lines),
        "spans",
        sum(len(q["points"]) // 4 - 1 - q["skip"] for q in lines),
        "columns",
        sum(bool(n) for q in lines for n in q["points"][3::4]),
    )
    print(len(encoded), "bytes,", len(gzip.compress(encoded.encode())), "compressed")


if __name__ == "__main__":
    main()
