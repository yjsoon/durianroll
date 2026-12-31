"""Filter the inferred Fly Around SG canopy to established urban park walks.
See PARK-CANOPY.txt for input layers and interpretation.

From project root, with Python 3.11+, NumPy, Shapely 2.1+ and pyproj
python -B public/map/build_park_canopy.py path/to/fly-around-sg path/to/data
"""

import argparse
import gzip
import json
import math
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from build_grounds import (
    clean,
    corridor,
    encode,
    layer,
    pairs,
    project,
    raw,
    read,
    rect,
    root,
    survey,
)
from build_verges import clear, streets


def polygons(path):
    for kind, coordinates, props in raw(path):
        for rings in [coordinates] if kind == "Polygon" else coordinates:
            yield (
                clean(sh.Polygon(project(rings[0]), [project(q) for q in rings[1:]])),
                props,
            )


def walks(data):
    # Require evidence of an existing walk (URA's plan can include proposals).
    # Keep away from MacRitchie and the previously illustrated reserve trails.
    tracks = []
    for kind, coords, info in raw(data / "public_tracks.geojson"):
        if info["PARK_TYPE"] != "Park" or info["ALLOW_WALKING"] != "Y":
            continue
        title = (info["PARK"] or "").strip().upper()
        if not title or title.startswith(
            ("MACRITCHIE", "WINDSOR", "PULAU", "BUKIT TIMAH", "DAIRY FARM", "CHESTNUT")
        ):
            continue
        beach = title.startswith(
            (
                "EAST COAST PARK",
                "CHANGI BEACH",
                "PASIR RIS PK",
                "WEST COAST PARK",
                "SEMBAWANG PK",
            )
        )
        for piece in [coords] if kind == "LineString" else coords:
            if len(piece) > 1:
                tracks.append((sh.LineString(project(piece)), title, beach))
    size = Counter()
    for line, title, _ in tracks:
        size[title] += line.length
    return [row for row in tracks if size[row[1]] >= 540]


def boundaries(data):
    zones = []
    avoid = []
    for park, p in polygons(data / "nparks_reserves.geojson"):
        if p["N_RESERVE"]:
            avoid.append(park)
        elif park.area >= 5000:
            zones.append(park)
    for park, p in polygons(data / "mp25_parks.geojson"):
        if park.area >= 5000 and p["CLASSIFCTN"] != "MARINE PARK":
            zones.append(park)
    for area, p in polygons(data / "nature_plan.geojson"):
        if p["CLASSIFCTN"].strip() == "NATURE RESERVE":
            avoid.append(area)
    return sh.STRtree(zones), avoid


def canopy(base, tracks, zones):
    path = sh.STRtree([p[0] for p in tracks])
    source = base / "public" / "island"
    parts = []
    for i, j, *_ in json.loads((source / "index.json").read_text())["tiles"]:
        x, z = i * 512, j * 512
        bounds = sh.box(x, z, x + 512, z + 512)
        if not len(path.query(bounds, predicate="dwithin", distance=142)) or not len(
            zones.query(bounds)
        ):
            continue
        with gzip.open(source / "t" / f"{i}_{j}.gz") as fp:
            page = json.load(fp)
        # The t0 boundary excludes procedurally added estate plants.
        pts = np.array(page.get("t", [])[: page.get("t0")], int).reshape(-1, 5)
        if not len(pts):
            continue
        pts[:, :2] += [x * 10, z * 10]
        pts[:, :3] = np.rint(pts[:, :3] / 10)
        pts = pts[pts[:, 2] >= 5]
        inside = np.unique(zones.query(sh.points(pts[:, :2]), predicate="within")[0])
        if not len(inside):
            continue
        pts = pts[inside]
        pair, dist = path.query_nearest(
            sh.points(pts[:, :2]),
            max_distance=141,
            return_distance=True,
            all_matches=False,
        )
        use = dist > 3.4
        if np.any(use):
            parts.append(np.column_stack((pts[pair[0, use]], pair[1, use])))
    return np.concatenate(parts)


def lawns(paths, zones):
    # Offset low grass and wildflowers onto the verge. No collisions.
    # Finer spacing around open lawns, fewer tufts under the denser trees.
    sites = []
    for line, title, coast in paths:
        step = 2.5 if title.startswith("BISHAN-ANG") else 9 if coast else 16
        if line.length < step * 0.5:
            continue
        samples = np.arange(step * 0.4, line.length, step)
        p = sh.get_coordinates(sh.line_interpolate_point(line, samples))
        look = sh.get_coordinates(sh.line_interpolate_point(line, samples + 0.8))
        look -= sh.get_coordinates(sh.line_interpolate_point(line, samples - 0.75))
        length = np.maximum(0.001, np.linalg.norm(look, axis=1))
        right = look[:, ::-1] * [1, -1] / length[:, None]
        seed = np.rint(p[:, 0] * 143 + p[:, 1] * 233).astype(int)
        for side in [-1, 1]:
            off = 3.9 + ((seed + side * 23) % 73) * 0.093
            use = (seed * side % 13 < 11) if step < 6 else (seed * side % 13 < 8)
            sites.append(np.rint((p + right * off[:, None] * side)[use]))
    pts = np.unique(np.concatenate(sites).astype(int), axis=0)
    return pts[np.unique(zones.query(sh.points(pts), predicate="within")[0])]


def masks(data, paths, forbidden):
    _, blocks, gaps = streets()

    def block(item, r):
        blocks.append(item)
        gaps.append(r)

    for p in forbidden:
        block(p, 9)
    for line, _, _ in paths:
        block(line, 3.4)
    for t, c, p in raw(data / "park_facilities.geojson"):
        if t != "Point" or p["CLASS"] == "CARPARK":
            continue
        room = {
            "DOG-AREA": 13,
            "PLAYGROUND": 10,
            "FITNESS AREA": 7,
            "MULTIPURPOSE COURT": 13,
            "BBQ PIT": 4.7,
            "ALLOTMENT GARDEN": 8,
            "THERAPEUTIC GARDEN": 8,
            "CAMPSITE": 7,
        }.get(p["CLASS"], 3.4)
        block(sh.Point(project(c)), room)
    # Leave room along precisely the launch lanes used by local outings.
    launches = json.loads(
        subprocess.check_output(
            [
                "node",
                "--import",
                "tsx",
                "--input-type=module",
                "-e",
                "import {walks} from './src/walks.ts';console.log(JSON.stringify(Object.values(walks).map(w=>w.start)))",
            ]
        )
    )
    lanes = []
    for start in launches:
        x, z, d, yaw = [start[k] for k in ("x", "z", "d", "yaw")]
        lanes.append((corridor([x, z], yaw, -d * 4.1, 68), max(3.8, d * 1.15)))
    for _, _, x, z, h, *_ in layer("arrivals"):
        block(corridor([x, z], h, -2.7, 10), 3.1)
    model = json.loads(
        subprocess.check_output(["node", "--import", "tsx", "walk-bounds.ts"])
    )
    for p in model["polygons"]:
        block(clean(sh.Polygon(p)), 4.5)
    for x, z, h, l, w in model["boxes"]:
        block(rect([x, z], h, l, w), 4.5)
    for x, z, r in model["discs"]:
        block(sh.Point(x, z), 4.5 + r)
    for key in layer("forest-files"):
        page = read("forest/" + key)
        off = np.asarray(key.split("_"), int) * 2048
        for _, _, _, *points in page["paths"]:
            block(sh.LineString(off + pairs(points) * 0.1), 55)
    for ring in read("overview")["water"]:
        if len(ring) >= 6:
            block(clean(sh.Polygon(pairs(ring))), 2.8)
    for key, trees in read("greenery").items():
        off = np.asarray(key.split("_"), int) * 256
        points = off + np.asarray(trees).reshape(-1, 5)[:, :2]
        blocks.extend(sh.points(points))
        gaps.extend([6.8] * len(points))
    return blocks, gaps, lanes


def local_clear(rows):
    # Reject trunks over built paths, parked vehicles or play surfaces.
    # All tests are made in metres after snapping to the final metre grid.
    points = sh.STRtree(sh.points(rows[:, :2]))
    valid = np.ones(len(rows), bool)

    def block(shapes, width):
        if len(shapes):
            valid[points.query(shapes, predicate="dwithin", distance=width)[1]] = False

    def at(coords, gap):
        if len(coords):
            block(sh.points(coords), gap)

    survey_tiles = set(survey)
    foot = set(layer("footways"))
    yard = set(layer("grounds"))
    city = set(read("overview")["chunks"])
    for key in sorted(survey_tiles | yard | city):
        origin = np.asarray(key.split("_"), int) * 2048
        x, z = origin
        if not len(points.query(sh.box(x - 115, z - 115, x + 2163, z + 2163))):
            continue
        if key in city:
            base = read(key)
            at([[a, b] for a, b, _ in base.get("t", [])], 6.4)
            at([p[:2] for p in base.get("l", []) + base.get("sign", [])], 2.5)
            block([sh.Polygon(pairs(p)) for _, _, _, p, _ in base["b"]], 4.8)
            block(
                [sh.LineString(pairs(p)) for _, _, p in base["r"]],
                [w * 0.5 + 2.38 for w, _, _ in base["r"]],
            )
            block(
                [
                    clean(sh.Polygon(pairs(p)))
                    for style, p, *_ in base["a"]
                    if style == "water" and len(p) >= 6
                ],
                2.3,
            )
        if key in survey_tiles:
            detail = read("streets/" + key)
            block(
                [
                    clean(sh.Polygon(pairs(p), [pairs(t) for t in holes]))
                    for p, *holes in detail["rd"]
                ],
                2.1,
            )
            block(
                [sh.LineString(pairs(p)) for p in detail["foot"] if len(p) >= 4], 3.43
            )
            block(
                [sh.LineString(pairs(p)) for p in detail["rail"] if len(p) >= 4], 1.85
            )
            block(
                [
                    sh.Polygon(pairs(p))
                    for p in detail["shelter"] + detail["link"]
                    if len(p) >= 6
                ],
                2.3,
            )
            at([p[:2] for p in detail["bollard"]], 2.05)
        if key in foot:
            block(
                [
                    clean(sh.Polygon(origin + pairs(p) * 0.1))
                    for _, p, *_ in read("footways/" + key)
                ],
                2.11,
            )
        if key not in yard:
            continue
        estate = read("grounds/" + key)

        def sites(entries, origin=origin):
            return np.asarray([r[:2] for r in entries], float) * 0.1 + origin

        trees = estate.get("t")
        if trees:
            at(sites(trees), 6.4)
        fixtures = estate.get("g")
        if fixtures:
            at(
                sites(fixtures),
                [
                    5 if f[2] in (54, 55, 56, 57, 72, 74, 81, 84, 85, 86) else 2.8
                    for f in fixtures
                ],
            )
        bays = estate.get("l")
        if bays:
            at(sites(bays), [math.hypot(row[3], row[4]) * 0.05 + 1.8 for row in bays])
        block(
            [
                rect(origin + [a * 0.1, b * 0.1], h * 0.001, l * 0.1, w * 0.1)
                for a, b, _, h, l, w, _ in estate.get("m", [])
            ],
            3.78,
        )
        block(
            [
                clean(sh.Polygon(origin + pairs(p) * 0.1))
                for _, p, *_ in estate.get("p", [])
            ],
            2.94,
        )
        lines = estate.get("w", [])
        block(
            [sh.LineString(origin + pairs(p) * 0.1) for _, _, *p in lines],
            [w * 0.05 + 2.07 for _, w, *_ in lines],
        )
    for path in sorted((root / "habitats").glob("*.bin")):
        for key, habitat in read("habitats/" + path.stem).items():
            origin = np.asarray(key.split("_"), int) * 2048
            x, z = origin
            if not len(points.query(sh.box(x - 105, z - 105, x + 2153, z + 2153))):
                continue
            block(
                [sh.LineString(origin + pairs(p) * 0.1) for _, *p in habitat["p"]], 3.55
            )
            if habitat["c"]:
                endpoints = (
                    np.asarray(habitat["c"]).reshape(-1, 5)[:, :4].reshape(-1, 2, 2)
                    * 0.1
                    + origin
                )
                block(sh.linestrings(endpoints), 2.9)
    return rows[valid]


def select(available, paths):
    # Keep natural openings between trees. Thin across the tile seams,
    # favouring taller canopies. The lookup is deliberately sparse.
    field = defaultdict(list)
    for rec in available[np.argsort(-available[:, 2], kind="stable")]:
        x, z, h, r, kind, path = (int(v) for v in rec)
        i, j = x // 13, z // 13
        h = min(h, 26)
        _, title, coast = paths[path]
        forest = kind >= 7
        spacing = 11.6 if forest else 9.3
        if any(
            (x - a) ** 2 + (z - b) ** 2 < spacing**2
            for u in (i - 1, i, i + 1)
            for v in (j - 1, j, j + 1)
            for a, b, *_ in field.get((u, v), ())
        ):
            continue
        # Positions and heights are inferred canopy samples. The illustrated
        # species and bloom groupings are art direction, not survey labels.
        seed = (x * 997 + z * 9337 + x * z * 13) % 251
        if coast:
            form = (
                13
                if kind == 6 or (kind in (0, 1, 2, 3) and seed < 116)
                else 14
                if seed < 207 or h > 19
                else 10
            )
        elif kind == 6 and seed < 74:
            form = 13
        elif forest:
            form = 10
        else:
            # Neighbouring crowns tend to flower alike.
            choice = (29 * (x // 49) + 31 * (z // 49)) % 11
            form = (
                (12 if choice < 5 else 11)
                if seed < 65 or (choice < 2 and seed < 129)
                else 10
            )
        if form == 13:
            r = min(r, 39)
        if form == 14:
            r = min(r, 51)
        field[i, j].append((x, z, h, r, form, title))
    return sorted(p for group in field.values() for p in group)


def save(args, filename, cells, count):
    content = encode(cells)
    dest = root / filename
    print(filename, count, "in", len(cells), "cells,", len(content), "bytes")
    if args.check:
        assert dest.read_bytes() == content, dest
    else:
        dest.write_bytes(content)


def build(args):
    tracks = walks(args.data)
    zones, protected = boundaries(args.data)
    original = canopy(args.base, tracks, zones)
    print("Canopy candidates", len(original), flush=True)
    tufts = lawns(tracks, zones)
    blocks, gaps, lanes = masks(args.data, tracks, protected)
    # Check both layers in one pass over the road, path and building tiles.
    # Negative height labels soft underplanting, allowed near launch lanes.
    plants = np.concatenate(
        [original, np.pad(tufts, ((0, 0), (0, 4)), constant_values=-1)]
    )
    rows = local_clear(clear(plants, blocks, gaps))
    paths, widths = zip(*lanes)
    result = select(clear(rows[rows[:, 2] >= 0], list(paths), list(widths)), tracks)
    cells = defaultdict(list)
    for x, z, h, r, form, _ in result:
        cells[f"{x // 256}_{z // 256}"].extend([x % 256, z % 256, h, r, form])
    save(args, "park-canopy.bin", cells, len(result))
    print("Forms", Counter(t[4] for t in result))
    cells.clear()
    meadow = clear(
        rows[rows[:, 2] < 0],
        sh.points(np.array([p[:2] for p in result])),
        [2.1] * len(result),
    )
    for x, z, *_ in meadow:
        cells[f"{x // 256}_{z // 256}"].extend([int(x % 256), int(z % 256)])
    save(args, "park-meadow.bin", cells, len(meadow))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("data", type=Path)
    parser.add_argument("--check", action="store_true")
    build(parser.parse_args())
