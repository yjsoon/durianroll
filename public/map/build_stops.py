"""Choose dry camera locations for the stop picker.

Locations are in the same local metres as life.bin. Project possible viewing
positions onto actual footpaths near the stop, then consider open verges.
Keep the whole sightline around the durian clear. This is a presentation
layer for the stop picker. It does not change service geography.
"""

import math, json, gzip, sys
from pathlib import Path
from functools import lru_cache
from collections import Counter
import numpy as np
import shapely as sh
from stop_geometry import platforms, pier_polygons

root = Path(__file__).parent


def read(name):
    path = root / (name + ".bin")
    return json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {}


def coords(l):
    return list(zip(l[::2], l[1::2]))


def polygon(l, holes=()):
    return sh.Polygon(coords(l), [coords(h) for h in holes])


world = read("overview")
verges = read("greenery")
data = read("life")
land = sh.STRtree([polygon(l) for l in world["land"]])
centres = read("sky")["sky"]
plans = read("passages") + json.loads(
    (root.parent.parent / "src/cbd-arcades.json").read_text()
)
openings = {row[0]: row[4] for row in plans if row[1] >= 285}
water = sh.STRtree([polygon(l) for l in world["water"]])
stops = {s[2]: s for s in data["stops"]}


@lru_cache(12)
def tile(i, j):
    k = str(i) + "_" + str(j)
    raw = read(k)
    detail = read("streets/" + k)
    buildings = []
    for _, _, _, ring, k in raw.get("b", ()):
        if k in openings:
            buildings.extend(pier_polygons(centres[k], openings[k]))
        else:
            buildings.append(polygon(ring))
    roads = [polygon(r[0], r[1:]) for r in detail.get("rd", ())]
    surveyed = list(roads)
    trees = [sh.Point(*pt[:2]) for pt in raw.get("t", ())]
    for u in range(i * 8, i * 8 + 8):
        for v in range(j * 8, j * 8 + 8):
            offsets = verges.get(f"{u}_{v}", ())
            trees.extend(
                sh.Point(u * 256 + x, v * 256 + z)
                for x, z in zip(offsets[::5], offsets[1::5])
            )
    paths = [sh.LineString(coords(p)) for p in detail.get("foot", ())]
    for w, _, p in raw.get("r", ()):
        if w >= 2.9:
            roads.append(sh.LineString(coords(p)).buffer(w * 0.5, quad_segs=3))
    fixtures = [sh.Point(p[0], p[1]) for key in ("l", "sign") for p in raw.get(key, ())]
    fixtures.extend(sh.Point(p[:2]) for p in detail.get("bollard", ()))
    fixtures.extend(sh.LineString(coords(p)) for p in detail.get("rail", ()))
    # LTA pole footprints in streets/*.bin are alternate representations.
    # The in-game shelter sits relative to the fitted bus, not this stub.
    return [sh.STRtree(s) for s in (buildings, roads, paths, fixtures, surveyed, trees)]


def select(group, rect):
    return list(group.geometries[group.query(rect)])


stats = Counter()
views = {}


def choose(code, dx, dz, bx, bz):
    x, z = stops[code][:2]
    lim = 69
    rect = sh.box(x - lim, z - lim, x + lim, z + lim)
    solid, asphalt, foot, props, measured, trees = [], [], [], [], [], []
    for i in range(math.floor((x - lim) / 2048), math.floor((x + lim) / 2048) + 1):
        for j in range(math.floor((z - lim) / 2048), math.floor((z + lim) / 2048) + 1):
            for group, idx in zip(
                (solid, asphalt, foot, props, measured, trees), tile(i, j)
            ):
                group.extend(select(idx, rect))
    hard = sh.STRtree(solid + asphalt + select(water, rect))
    kerb = sh.STRtree(solid + measured + select(water, rect))
    obstacles = sh.STRtree(props + trees)
    trunks = sh.STRtree(trees)
    walls = sh.STRtree(solid)
    ground = sh.STRtree(select(land, rect))

    def clear(
        candidates,
        buffer,
        extended=False,
        tight=False,
        path_only=False,
    ):
        if not len(candidates):
            return
        xy = np.round(candidates[:, :2], 2)
        to = xy - np.array([bx, bz])
        side = to[:, 0] * dz - to[:, 1] * dx
        along = to[:, 0] * dx + to[:, 1] * dz
        dist = np.hypot(*to.T)
        # Reject a point in front of the bus, and avoid the middle of the
        # shelter or a lane on either side of a curved stop.
        subset = (
            (dist >= 9)
            & (dist <= 56)
            & (abs(side) > 2.85)
            & (np.hypot(xy[:, 0] - x, xy[:, 1] - z) > 7.5)
        )
        if not extended:
            subset &= (side > 3.3) & (along > 6)
        if not np.any(subset):
            return
        # Favour a front three-quarter view. Bring the vehicle close
        # enough for its destination display to be legible on a phone.
        cost = (
            abs(along - 12.6)
            + 1.6 * abs(side - 6.4)
            + np.maximum(0, 5.7 - side) * 2.5
            + 0.6 * abs(along - 1.94 * side)
            + candidates[:, 2]
        )
        ids = np.flatnonzero(subset)
        ids = ids[np.argsort(cost[ids], kind="stable")]
        pts = xy[ids]
        # A 1.15 m durian puts the lens just over four metres back.
        # The conserved flats add balconies and shop awnings that can
        # extend well past the mapped wall. Leave room to turn the camera.
        face = np.array([bx + dx * 1.05, bz + dz * 1.05])
        view = face - pts
        view /= np.linalg.norm(view, axis=1)[:, None]
        back = pts - 4.42 * view
        bodies = sh.linestrings(
            np.stack((pts + 0.42 * view, pts - 0.25 * view), axis=1)
        )
        cameras = sh.linestrings(np.stack((pts, back), axis=1))
        valid = np.zeros(len(pts), dtype=bool)
        valid[ground.query(cameras, predicate="within")[0]] = True
        for tree, lines, dist in (
            (kerb if path_only else hard, bodies, buffer),
            (obstacles, bodies, max(buffer, 0.4)),
            (obstacles, cameras, 0.22 if tight else 0.72),
            (walls, cameras, 0.64 if tight else 1.88),
        ):
            valid[tree.query(lines, predicate="dwithin", distance=dist)[0]] = False
        if np.any(valid):
            lines = sh.linestrings(
                np.stack((back, np.tile(face, (len(back), 1))), axis=1)
            )
            valid[
                walls.query(
                    lines, predicate="dwithin", distance=0.12 if tight else 0.82
                )[0]
            ] = False
            # Keep the bus nose and the top of the player out of a nearby
            # tree trunk. Distant railings beside the stop are desirable.
            if not tight:
                front = sh.linestrings(np.stack((pts, pts + 4.5 * view), axis=1))
                valid[obstacles.query(front, predicate="dwithin", distance=0.43)[0]] = (
                    False
                )
        if np.any(valid):
            # A safe arrival spot may still put an avenue tree in
            # front of the route display. Score the closest safe
            # options against both the nose and centre of the bus.
            choices = np.flatnonzero(valid)[:96]
            nose = np.array([bx + dx * 5.66, bz + dz * 5.66])
            ray = sh.linestrings(
                np.stack((back[choices], np.tile(nose, (len(choices), 1))), axis=1)
            )
            score = cost[ids[choices]].copy()
            for beams, tree, width, cost_if_blocked in (
                (lines[choices], trunks, 0.84, 14.0),
                (ray, trunks, 0.88, 21.0),
                (ray, walls, 0.51, 25.0),
                (ray, obstacles, 0.13, 4.0),
            ):
                blocked = tree.query(beams, predicate="dwithin", distance=width)[0]
                score[blocked] += cost_if_blocked
            i = choices[np.argmin(score)]
            p, q = pts[i]
            return [
                float(p),
                float(q),
                round(math.atan2(view[i, 0], -view[i, 1]), 5),
                int(candidates[ids[i], 2] == 0),
            ]

    samples = []
    for path in foot:
        dist = path.project(sh.Point(x, z))
        for value in np.arange(max(dist - 32, 0), min(dist + 32, path.length), 1.16):
            loc = path.interpolate(value)
            samples.append((loc.x, loc.y, 0.0))
    for along in np.arange(8, 25, 1.3):
        for across in np.arange(3.1, 17, 1.15):
            samples.append(
                (bx + dx * along + dz * across, bz + dz * along - dx * across, 8.5)
            )
    pos = clear(np.asarray(samples), 0.52)
    method = "main"
    if not pos:
        method = "extended"
        for along in np.arange(-34, 36, 1.55):
            for across in np.arange(-27, 37, 1.35):
                samples.append(
                    (bx + dx * along + dz * across, bz + dz * along - dx * across, 9.0)
                )
        samples = np.asarray(samples)
        pos = clear(samples, 0.48, True)
        if not pos:
            method = "tight"
            pos = clear(samples, 0.39, True, True)
        if not pos:
            # Dense shophouse streets can have only a metre of footpath.
            # Resample the dry edge more finely before changing sides.
            narrow = [
                [bx + dx * a + dz * b, bz + dz * a - dx * b, 10.5]
                for a in np.arange(-31, 33, 0.61)
                for b in np.arange(-16, 14, 0.24)
            ]
            samples = np.concatenate((samples, np.asarray(narrow)))
            pos = clear(samples, 0.38, True, True)
        if not pos and measured:
            # Where a generic centreline width covers the entire pavement,
            # prefer the surveyed footpath outside LTA's kerb polygon.
            method = "kerb"
            pos = clear(samples[samples[:, 2] == 0], 0.49, True, True, True)
    if not pos:
        # Terminals and expressways sometimes have no walkable street edge.
        # Keep their listing, but do not offer a shortcut to a traffic lane.
        stats["no safe point"] += 1
        print(code, stops[code][3], "no nearby point")
        return
    stats[method] += 1
    stats["footpath" if pos[-1] else "verge"] += 1
    if code in ("10141", "10149", "03501", "03509"):
        print(code, pos, "bus at", round(bx, 1), round(bz, 1), flush=True)
    views[code] = pos


only = next((q[7:].split(",") for q in sys.argv if q.startswith("--only=")), [])
pending = []
for code, dx, dz, bx, bz in platforms(data):
    x, z = stops[code][:2]
    if only and code not in only:
        continue
    pending.append((math.floor(x / 2048), math.floor(z / 2048), code, dx, dz, bx, bz))
for i, (_, _, *info) in enumerate(sorted(pending, key=lambda e: e[:3])):
    choose(*info)
    if (i + 1) % 500 == 0:
        print(i + 1, stats, flush=True)
print("Stops", len(pending), "views", len(views), stats, flush=True)
if only:
    for code, view in views.items():
        print(code, view)
    sys.exit(len(set(only)) - len(views))
if "--check" in sys.argv:
    assert views == data.get("views")
    sys.exit()
assert len(views) == len(data["calls"])
data["views"] = views
(root / "life.bin").write_bytes(
    gzip.compress(
        json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0
    )
)
