"""Build Durian Roll's reserve trail and canopy tiles.

python -B public/map/build_forest.py FLY TRAILS FACILITIES BOUNDARIES TRACKS
See FOREST.txt for input snapshots, attribution and representation limits.
"""

import argparse
import gzip
import json
import math
from collections import Counter, defaultdict
from itertools import pairwise
from pathlib import Path

import numpy as np
import shapely as sh
from build_grounds import (
    clean,
    dm,
    encode,
    heading,
    layer,
    name,
    pairs,
    project,
    raw,
    read,
    root,
    span,
    src,
    survey,
    tile,
    unit,
)
from build_verges import clear
from shapely.ops import substring

# Select named alignments once. Numbered outings in the same dataset
# retrace, or run slightly parallel to, the individual trails.
earth = {
    "MacRitchie Nature Trail",
    "Lornie Trail",
    "Sime Track",
    "Terentang Track",
    "Rifle Range Link-Sime Track",
    "Rifle Range Link, MR pipeline",
    "Golf Link",
    "Venus Link",
    "Venus Loop",
    "Venus Walk",
    "Squirrel Trail",
    "Hanguana Trail",
    "Drongo Trail",
    "South View Path",
    "Cave Path",
    "Kruing Path",
    "Jungle Fall Path",
    "Taban Loop",
    "Rengas Path",
    "Catchment Path",
}
board = {"Prunus Trail", "Petai Trail", "Jering Trail", "Chemperai Trail"}
paths = {
    **dict.fromkeys(earth, 0),
    **dict.fromkeys(board, 1),
    "Route 1": 2,
    "Summit Step": 3,
}
titles = {
    "Route 1": "Bukit Timah Summit",
    "Rifle Range Link, MR pipeline": "Rifle Range Link",
    "Rifle Range Link-Sime Track": "Rifle Range Link",
}


def lines(source):
    for kind, coords, prop in raw(source):
        for points in coords if kind == "MultiLineString" else [coords]:
            line = sh.LineString(project(points))
            if line.length >= 1:
                yield line, prop


def trails(args):
    trails = list(lines(args.trails))
    end = next(
        l.coords[-1]
        for l, p in trails
        if p["TRAIL_NAME"].strip() == "MacRitchie Nature Trail"
    )
    for line, prop in trails:
        title = prop["TRAIL_NAME"].strip()
        # Skip the other Drongo Trail at Chestnut. Connect the end of
        # Venus Link to Terentang with the small missing piece of Route 4.
        if title == "Drongo Trail" and prop["TRAIL_TYPE"] != 3:
            continue
        if title == "MNT Route 4" and 65 < line.length < 67:
            yield "Venus Link", 0, line
        if title in paths:
            # Two mapped vertices enter an existing shelter. Skirt its
            # south wall by 3 m to preserve solid building contacts.
            if prop["OBJECTID"] == 85931:
                coords = list(line.coords)
                coords[4:6] = [(-4974.2, -6922), (-4965.6, -6917.1)]
                line = sh.LineString(coords)
            if prop["OBJECTID"] == 85899:
                # The open steel tower sits about a metre from the last
                # segment. Keep its surveyed centre and bend Sime Track
                # out by up to five metres to pass the corner columns.
                points = list(line.coords)
                points[-2:-1] = [
                    (-5521.4, -7343.5),
                    (-5518.5, -7341.9),
                    (-5515.3, -7341.2),
                    (-5512.8, -7338.7),
                    (-5510.3, -7335.6),
                    (-5509.0, -7332.8),
                    (-5509.7, -7329.8),
                ]
                line = sh.LineString(points)
            yield titles.get(title, title), paths[title], line
        if title == "MNT Route 4" and line.length > 3600:
            # A short walkway runs between the two surveyed endpoints.
            yield "MacRitchie Reservoir", 2, sh.LineString([*line.coords[26:28], end])
    # The reservoir park footway links the two ends of the forest circuit.
    # It has no name in the hiking layer. Allow a narrow central promenade
    # but do not use the service road as a nature trail.
    for line, prop in lines(args.tracks):
        if prop["OBJECTID"] == 12119:
            yield "MacRitchie Reservoir", 2, line
        if prop["OBJECTID"] == 12149 and 18 < line.length < 22:
            # The short Windsor footpath joins Venus Loop to Hanguana.
            yield "Hanguana Trail", 0, line


def alignments(args):
    # A few mapped endpoints stop just short of a junction. Make the
    # last few metres continuous so a player can follow the whole trail.
    # Larger gaps remain separate. Never create a route across a reserve.
    network = list(trails(args))
    for index, (title, style, line) in enumerate(network):
        coords = list(line.coords)
        if not line.is_closed:
            for end in (0, -1):
                p = sh.Point(coords[end])
                distance, i = min(
                    (p.distance(l), j)
                    for j, (_, _, l) in enumerate(network)
                    if j != index
                )
                if 1.8 < distance < 10:
                    other = network[i][2]
                    q = other.interpolate(other.project(p)).coords[0]
                    if end == 0:
                        coords.insert(0, q)
                    else:
                        coords.append(q)
        # Use this extension in later nearest-neighbour queries so an
        # endpoint pair gets only one connecting segment.
        network[index] = title, style, sh.LineString(coords)
        yield network[index]


def point(line, at):
    return np.asarray(line.interpolate(max(0, at)).coords[0])


def frame(line, at):
    along = unit(point(line, at + 0.8) - point(line, at - 0.8))
    return along, np.array([-along[1], along[0]])


def reserve_mask(args):
    areas = []
    for kind, coords, prop in raw(args.boundaries):
        if kind == "Polygon" and prop["CLASSIFCTN"] == "NATURE RESERVE":
            areas.append(
                clean(sh.Polygon(project(coords[0]), [project(h) for h in coords[1:]]))
            )
    mask = sh.union_all(areas)
    sh.prepare(mask)
    return mask


def build_paths(routes, tiles, water):
    # One lazy pavement feature per ~32 m, including all intervening bends.
    # Equal intervals avoid a last very short slice with duplicate points.
    for label, style, line in routes:
        n = math.ceil(line.length / 36.0)
        for i in range(n):
            piece = substring(line, line.length * i / n, line.length * (i + 1) / n)
            mid = piece.length / 2
            center = point(piece, mid)
            key = tile(center)
            assert name(key) in survey
            coords = dm(key, piece.coords)
            flat = []
            for j in range(0, len(coords), 2):
                if coords[j : j + 2] != flat[-2:]:
                    flat.extend(coords[j : j + 2])
            if len(flat) < 4:
                continue
            edge = 0
            if style == 1:
                normal = frame(piece, mid)[1]
                left, right = [
                    sh.Point(center + normal * s).distance(water) for s in (-9, 9)
                ]
                edge = 1 if right < left else -1
            data = tiles[name(key)]
            if style != 1 and piece.distance(water) < 5:
                data["shore"].append(len(data["paths"]))
            data["paths"].append([label, style, edge, *flat])


def shoreline(routes, tiles, water):
    # Store short bank segments only along the reservoir and its approaches.
    # Point order gives the side on which to paint reflections and shallows.
    paths = sh.STRtree([l for _, _, l in routes])
    for area in sh.get_parts(water):
        if (
            not 850000 < area.area < 950000
            or area.distance(sh.Point(-2163, -6715)) > 75
        ):
            continue
        points = np.asarray(sh.orient_polygons(area).exterior.coords)
        for a, b in pairwise(points):
            line = sh.LineString([a, b])
            if line.length < 0.3 or not len(
                paths.query(line, predicate="dwithin", distance=108)
            ):
                continue
            n = math.ceil(line.length / 43)
            for i in range(n):
                first = a + (b - a) * (i / n)
                last = a + (b - a) * ((i + 1) / n)
                key = tile((first + last) * 0.5)
                if name(key) in tiles:
                    tiles[name(key)]["banks"].append(dm(key, [first, last]))


def on_verge(p, network, line, margin, water, blocked):
    # Place a prop parallel to the path, facing the centreline. At a fork
    # test both sides and a few adjacent positions along the verge.
    at = line.project(p)
    for along in (0, -1.8, 1.8, -3.7, 3.7, -5.3, 5.3):
        offset = min(line.length, max(0, at + along))
        centre = point(line, offset)
        normal = frame(line, offset)[1]
        if np.dot(normal, np.array(p.coords[0]) - centre) < 0:
            normal *= -1
        for sign in (1, -1):
            side = sign * normal
            candidate = np.round(centre + side * (margin + 0.14), 1)
            q = sh.Point(candidate)
            if (
                p.distance(q) < 8.0
                and not len(network.query(q, predicate="dwithin", distance=margin))
                and q.distance(water) > 0.72
                and not blocked(q)
            ):
                return q, heading(math.atan2(-side[0], -side[1]))
    return None


def fixtures(tiles, network, water, facilities, obstacles, clearance, duplicates):
    # Small differences between the source alignments can leave a
    # pavilion pillar on a path. Apply these offsets only in the game
    # and only when those exact fixtures still exist in the grounds data.
    margins = {53: 2.74, 67: 2.49, 77: 2.85, 81: 4.69}
    huts = []
    for key, data in tiles.items():
        origin = np.asarray(key.split("_"), int) * span
        for u, v, *_ in data.get("huts", []):
            point = sh.Point(origin + [u * 0.1, v * 0.1])
            huts.append(point)
            obstacles.append(point.buffer(2.42))
            clearance.append(2.69)
    fixed = sh.STRtree(obstacles)
    moved = []
    for key, index, kind, u, v, p, obstacle in facilities:
        margin = margins.get(kind)
        if not margin:
            continue
        # Where the grounds layer already includes a generic shelter,
        # use the named NParks hut in its surveyed position instead.
        if kind == 81 and any(p.distance(hut) < 18 for hut in huts):
            tiles[key]["verge"].append([index, kind, u, v])
            continue
        line = network.geometries[network.nearest(p)]
        if line.distance(p) >= margin:
            continue

        radius = 2.27 if kind == 81 else 1.01

        def blocked(q, radius=radius, obstacle=obstacle):
            if any(q.distance(a) < radius + r for a, r in moved):
                return True
            for j in fixed.query(q, predicate="dwithin", distance=radius + 1):
                if j == obstacle or j in duplicates:
                    continue
                if q.distance(fixed.geometries[j]) < radius + min(1, clearance[j] / 2):
                    return True
            return False

        choice = on_verge(p, network, line, margin, water, blocked)
        if choice is None:
            raise ValueError(f"No safe trail verge for {key} fixture {index} ({kind})")
        q, yaw = choice
        x, z = dm(tuple(map(int, key.split("_"))), q.coords[0])
        tiles[key]["verge"].append([index, kind, u, v, x, z, yaw])
        obstacles[obstacle] = q
        clearance[obstacle] = radius + 1.1
        moved.append((q, radius))


def hardware(args, routes, tiles, water, buildings):
    nearest = sh.STRtree([r[2] for r in routes])
    positions = []
    # NParks type 12 carries distance text. Type 8 has a position but
    # no copy, so label it using the closest mapped trail. A nearby hut
    # gets one nameplate and a representative park shelter where clear.
    order = {12: 0, 2: 1, 8: 2}
    rows = sorted(
        (order[p["BUILD_TYPE"]], p["OBJECTID"], project(c), p["BUILD_NAME"].strip())
        for k, c, p in raw(args.facilities)
        if k == "Point" and p["BUILD_TYPE"] in order
    )
    for kind, ref, position, label in rows:
        if kind == 1 and "Hut" not in label:
            continue
        marker = sh.Point(position)
        title, style, line = routes[nearest.nearest(marker)]
        if marker.distance(line) > (30 if kind == 0 else 22 if kind == 1 else 14):
            continue
        at = line.project(marker)
        here = point(line, at)
        tangent, normal = frame(line, at)
        side = 1 if np.dot(position - here, normal) > 0 else -1
        if kind == 0:
            label = label.replace(" / ", "/")
        if not label:
            label = title.removesuffix(" Nature Trail")
        # Turn each board across the trail with a little bias to the path.
        front = tangent - side * 0.27 * normal
        # The surveyed 0/11 marker lies in the middle of the widened fork.
        # Move to the nearby open verge. Angle both posts at the entry.
        point_on_verge = here + side * (2.27 if style == 1 else 2.9) * normal
        if ref in (4512, 4271):
            main = next(l for n, _, l in routes if n == "MacRitchie Nature Trail")
            front, across = frame(main, main.project(marker))
            if ref == 4512:
                point_on_verge = position - front * 8.75 + across * 1.34
                front -= across * 0.17
            else:
                point_on_verge = position - front * 2.05
                front += across * 0.26
        center = sh.Point(point_on_verge)
        # At a fork the closest side of one trail can be on another.
        if len(nearest.query(center, predicate="dwithin", distance=2.15)):
            alternative = on_verge(
                marker,
                nearest,
                line,
                2.68,
                water,
                lambda q: len(buildings.query(q, predicate="dwithin", distance=0.92)),
            )
            if alternative is None:
                continue
            center = alternative[0]
            point_on_verge = np.array(center.coords[0])
            front = tangent - (point_on_verge - here) * 0.093
        if (
            kind == 2
            and ref != 4271
            and any(center.distance(v) < 13 for v in positions)
        ):
            continue
        if center.distance(water) < 0.45 or len(
            buildings.query(center, predicate="dwithin", distance=0.92)
        ):
            continue
        positions.append(center)
        yaw = heading(math.atan2(front[0], front[1]))
        key = tile(point_on_verge)
        if name(key) not in tiles:
            continue
        tiles[name(key)]["signs"].append([*dm(key, point_on_verge), yaw, label, ref])
        if kind != 1:
            continue
        # Keep both the original location and width of existing buildings.
        # Where there already is a shelter footprint, only add the marker.
        if marker.distance(water) < 2.2 or len(
            buildings.query(marker, predicate="dwithin", distance=2.78)
        ):
            continue
        if len(nearest.query(marker, predicate="dwithin", distance=4.8)):
            continue
        key = tile(position)
        if name(key) in tiles:
            tiles[name(key)]["huts"].append([*dm(key, position), yaw, ref])
    return positions


def candidates(base, paths, reserves):
    samples = []
    island = base / "public" / "island"
    for i, j, *_ in json.loads((island / "index.json").read_text())["tiles"]:
        x, z = i * 512, j * 512
        if not len(
            paths.query(
                sh.box(x, z, x + 512, z + 512), predicate="dwithin", distance=38
            )
        ):
            continue
        with gzip.open(island / "t" / f"{i}_{j}.gz") as stream:
            data = json.load(stream)
        # t0 omits estate plantings inferred separately by the upstream map.
        rows = np.array(data.get("t", [])[: data.get("t0")], int).reshape(-1, 5)
        if len(rows):
            rows[:, :2] += [x * 10, z * 10]
            samples.append(rows)
    rows = np.concatenate(samples)
    pts = rows[:, :2] * 0.1
    # Keep the densest forest close to the trails inside URA's reserves.
    # Windsor crosses a reserve boundary, where we only fill the verge.
    pairs_within, gap = paths.query_nearest(
        sh.points(pts), max_distance=38, return_distance=True, all_matches=False
    )
    index = pairs_within[0]
    near = (gap > 4.2) & ((gap < 14) | sh.contains_xy(reserves, *pts[index].T))
    result = rows[index[near & (rows[index, 2] >= 55)]]
    return result


def canopy(base, routes, tiles, reserves, obstacles, clearance):
    paths = sh.STRtree([line for _, _, line in routes])
    rows = candidates(base, paths, reserves)
    # Work in metres for geometric distances, retain dm for rendering.
    rows = rows.astype(float)
    rows[:, :4] *= 0.1
    rows = clear(rows, obstacles, clearance)
    field = defaultdict(list)
    for x, z, h, radius, kind in rows[np.argsort(-rows[:, 2], kind="stable")]:
        key = tile((x, z))
        if name(key) not in tiles:
            continue
        u, v = math.floor(x / 8), math.floor(z / 8)
        if any(
            (x - a) ** 2 + (z - b) ** 2 < 56.25
            for i in (u - 1, u, u + 1)
            for j in (v - 1, v, v + 1)
            for a, b in field.get((i, j), ())
        ):
            continue
        field[u, v].append((x, z))
        tiles[name(key)]["trees"].append(
            [*dm(key, (x, z)), min(round(h), 31), round(radius * 10), int(kind)]
        )


def understorey(routes, tiles, obstacles, clearance):
    # Illustrative low flowers and giant taro. Use the dry verge,
    # keeping both sides clear of walkers and the pickup lane.
    flowers = [[-2167.2, -6710.9, 1], [-2168.2, -6722.8, 0], [-2178.1, -6722.0, 2]]
    shrubs = [
        [-2167.9, -6709.8],
        [-2170.2, -6711.2],
        [-2165.5, -6721.8],
        [-2171.8, -6725.6],
        [-2160.1, -6716.3],
    ]
    for i, (_, style, line) in enumerate(routes):
        angle = (i * 1.731) % 1
        spacing = 18 if style == 1 else 25
        for j, t in enumerate(
            np.arange(5 + spacing * angle, line.length - 0.3, spacing)
        ):
            side = 1 if (i + j) % 2 else -1
            distance = 2.86 + 0.95 * math.sin(i + j * 1.726) ** 2
            p = point(line, t) + frame(line, t)[1] * (distance * side)
            if np.linalg.norm(p - flowers[0][:2]) >= 25:
                flowers.append([*p, (i + j) % 3])
        for j, t in enumerate(np.arange(3 + 7 * angle, line.length - 0.3, 7.46)):
            side = 1 if (i + j) % 2 else -1
            distance = 2.71 + 0.82 * math.sin(i + j * 0.742) ** 2
            p = point(line, t) + frame(line, t)[1] * (distance * side)
            if np.linalg.norm(p - flowers[0][:2]) >= 17:
                shrubs.append(p)

    network = sh.STRtree([line for _, _, line in routes])

    def verge(rows, minimum):
        samples = np.array(rows)
        indices, dist = network.query_nearest(
            sh.points(samples[:, :2]), return_distance=True, all_matches=False
        )
        samples = samples[indices[0][dist > minimum]]
        # Clearance for big crowns can be relaxed for low plants.
        return clear(samples, obstacles, np.minimum(clearance, 1.05))

    for x, z, hue in verge(flowers, 2.76):
        key = tile((x, z))
        if name(key) in tiles:
            tiles[name(key)]["blooms"].append([*dm(key, (x, z)), int(hue)])

    nearby = []
    for key, data in tiles.items():
        origin = np.asarray(key.split("_"), int) * span
        for field_name in ("trees", "blooms", "huts"):
            for u, v, *_ in data.get(field_name, []):
                nearby.append(sh.Point(origin + [u * 0.1, v * 0.1]))
    field = defaultdict(list)
    samples = clear(verge(shrubs, 2.59), nearby, [1.25] * len(nearby))
    for x, z in samples:
        key = tile((x, z))
        if name(key) not in tiles:
            continue
        u, v = math.floor(x / 2), math.floor(z / 2)
        if any(
            (x - a) ** 2 + (z - b) ** 2 < 1.96
            for i in (u - 1, u, u + 1)
            for j in (v - 1, v, v + 1)
            for a, b in field.get((i, j), ())
        ):
            continue
        field[u, v].append((x, z))
        tiles[name(key)]["taro"].append(dm(key, (x, z)))


def build(args):
    tiles = defaultdict(lambda: defaultdict(list))
    routes = list(alignments(args))
    water = sh.union_all(
        [clean(sh.Polygon(pairs(r))) for r in read("overview")["water"] if len(r) >= 6]
    )
    build_paths(routes, tiles, water)
    shoreline(routes, tiles, water)
    network = sh.STRtree([l for _, _, l in routes])
    obstacles, clearance = [], []

    def block(obj, distance):
        obstacles.append(obj)
        clearance.append(distance)

    buildings = []
    facilities = []
    duplicates = set()
    for key in sorted(tiles):
        data = read(key)
        for _, _, _, r, _ in data["b"]:
            buildings.append(clean(sh.Polygon(pairs(r))))
            block(buildings[-1], 2.6)
        for width, _, r in data["r"]:
            block(sh.LineString(pairs(r)), 0.5 * width + 2)
        for x, z, h in data["t"]:
            block(sh.Point(x, z), max(5.5, h * 0.31))
        for ring, *holes in read("streets/" + key)["rd"]:
            block(clean(sh.Polygon(pairs(ring), [pairs(h) for h in holes])), 2)
        if key in layer("grounds"):
            grounds = read("grounds/" + key)
            origin = np.asarray(key.split("_"), int) * span
            for index, (x, z, k, *_) in enumerate(grounds.get("g", [])):
                site = sh.Point(origin + [x * 0.1, z * 0.1])
                facilities.append((key, index, k, x, z, site, len(obstacles)))
                block(site, 1.7)
            for x, z, *_ in grounds.get("t", []):
                block(sh.Point(origin + [x * 0.1, z * 0.1]), 5.5)
            for index, (style, width, *r) in enumerate(grounds.get("w", [])):
                l = sh.LineString(origin + pairs(r) * 0.1)
                block(l, 0.05 * width + 1)
                # An OSM path often traces the same trail a few metres away.
                # Keep genuine cross-paths and the rest of the estate layer.
                if style != 0:
                    continue
                probes = sh.line_interpolate_point(
                    l, np.linspace(0, l.length, max(7, math.ceil(l.length / 6)))
                )
                _, dist = network.query_nearest(
                    probes, return_distance=True, all_matches=False
                )
                if (
                    l.length >= 12 and np.mean(dist < 7.6) > 0.8 and np.max(dist) < 16
                ) or (l.length < 12 and np.max(dist) < 1.6):
                    tiles[key]["parallel"].append(index)
                    duplicates.add(len(obstacles) - 1)
    for key, points in read("greenery").items():
        origin = np.asarray(key.split("_"), int) * 256
        if name(tile(origin)) in tiles:
            for x, z, *_ in np.asarray(points).reshape(-1, 5):
                block(sh.Point(origin + [x, z]), 6)
    for x, z, *_ in layer("heritage"):
        block(sh.Point(x, z), 8)
    for part in sh.get_parts(water):
        block(part, 1.4)
    tower = next(
        project(point)
        for kind, point, details in raw(args.facilities)
        if kind == "Point"
        and details["OBJECTID"] == 1108
        and details["BUILD_NAME"].strip() == "Jelutong Tower"
    )
    spot = sh.Point(tower)
    assert len(sh.STRtree(buildings).query(spot, predicate="dwithin", distance=4)) == 0
    assert network.query_nearest(spot, return_distance=True)[1].min() > 5
    block(spot.buffer(3.9), 5)
    posts = hardware(args, routes, tiles, water, sh.STRtree(buildings))
    for p in posts:
        block(p, 2.5)
    fixtures(tiles, network, water, facilities, obstacles, clearance, duplicates)
    canopy(args.base, routes, tiles, reserve_mask(args), obstacles, clearance)
    understorey(routes, tiles, obstacles, clearance)

    def save(file, content):
        if args.check:
            assert file.read_bytes() == content, str(file) + " is out of date"
        else:
            file.write_bytes(content)

    save(
        src / "forest-sites.json",
        (
            json.dumps({"jelutong": np.round(tower, 2).tolist()}, separators=(",", ":"))
            + "\n"
        ).encode(),
    )
    folder = root / "forest"
    folder.mkdir(exist_ok=True)
    save(
        src / "forest-files.json",
        (json.dumps(sorted(tiles), separators=(",", ":")) + "\n").encode(),
    )
    stats = Counter()
    sizes = []
    for key, data in sorted(tiles.items()):
        raw_data = encode(data)
        sizes.append(len(raw_data))
        save(folder / (key + ".bin"), raw_data)
        stats.update({name: len(items) for name, items in data.items()})
    print(
        len(tiles),
        "tiles,",
        len({n for n, _, _ in routes}),
        "named paths,",
        round(sum(l.length for _, _, l in routes)),
        "m,",
        dict(stats),
    )
    print("bytes", sum(sizes), "largest", max(sizes))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ["base", "trails", "facilities", "boundaries", "tracks"]:
        parser.add_argument(arg, type=Path)
    parser.add_argument("--check", action="store_true")
    build(parser.parse_args())
