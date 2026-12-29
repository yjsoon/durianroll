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

root = Path(__file__).parent


def read(name):
    path = root / (name + ".bin")
    return json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {}


def coords(l):
    return list(zip(l[::2], l[1::2]))


def polygon(l, holes=()):
    return sh.Polygon(coords(l), [coords(h) for h in holes])


world = read("overview")
data = read("life")
land = sh.STRtree([polygon(l) for l in world["land"]])
water = sh.STRtree([polygon(l) for l in world["water"]])
stops = {s[2]: s for s in data["stops"]}


@lru_cache(12)
def tile(i, j):
    k = str(i) + "_" + str(j)
    raw = read(k)
    detail = read("streets/" + k)
    buildings = [polygon(l) for _, _, _, l, _ in raw.get("b", ())]
    roads = [polygon(r[0], r[1:]) for r in detail.get("rd", ())]
    paths = [sh.LineString(coords(p)) for p in detail.get("foot", ())]
    for w, _, p in raw.get("r", ()):
        if w >= 2.9:
            roads.append(sh.LineString(coords(p)).buffer(w * 0.5, quad_segs=3))
    fixtures = [
        sh.Point(p[0], p[1]) for key in ("l", "t", "sign") for p in raw.get(key, ())
    ]
    fixtures.extend(sh.Point(p[:2]) for p in detail.get("bollard", ()))
    fixtures.extend(sh.LineString(coords(p)) for p in detail.get("rail", ()))
    fixtures.extend(polygon(p) for p in detail.get("shelter", ()) if p)
    return [sh.STRtree(s) for s in (buildings, roads, paths, fixtures)]


def select(group, rect):
    return list(group.geometries[group.query(rect)])


stats = Counter()
views = {}


def choose(code, dx, dz, bx, bz):
    x, z = stops[code][:2]
    lim = 69
    rect = sh.box(x - lim, z - lim, x + lim, z + lim)
    solid, asphalt, foot, props = [], [], [], []
    for i in range(math.floor((x - lim) / 2048), math.floor((x + lim) / 2048) + 1):
        for j in range(math.floor((z - lim) / 2048), math.floor((z + lim) / 2048) + 1):
            for group, idx in zip((solid, asphalt, foot, props), tile(i, j)):
                group.extend(select(idx, rect))
    hard = sh.STRtree(solid + asphalt + select(water, rect))
    obstacles = sh.STRtree(props)
    walls = sh.STRtree(solid)
    ground = sh.STRtree(select(land, rect))

    def clear(candidates, buffer, allow_blind=False):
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
        if not allow_blind:
            subset &= (side > 3.3) & (along > 6)
        if not np.any(subset):
            return
        cost = (
            abs(along - 14.9)
            + 2 * abs(side - 5.8)
            + np.maximum(0, 4.9 - side) * 2
            + candidates[:, 2]
        )
        ids = np.flatnonzero(subset)
        ids = ids[np.argsort(cost[ids], kind="stable")]
        pts = xy[ids]
        # The camera sits behind the player. Account for its short boom
        # when testing building edges and barriers.
        face = np.array([bx + dx * 1.3, bz + dz * 1.3])
        view = face - pts
        view /= np.linalg.norm(view, axis=1)[:, None]
        back = pts - 2.35 * view
        bodies = sh.linestrings(
            np.stack((pts + 0.42 * view, pts - 0.25 * view), axis=1)
        )
        cameras = sh.linestrings(np.stack((pts, back), axis=1))
        valid = np.zeros(len(pts), dtype=bool)
        valid[ground.query(cameras, predicate="within")[0]] = True
        for tree, lines, dist in (
            (hard, bodies, buffer),
            (obstacles, bodies, max(buffer, 0.4)),
            (obstacles, cameras, 0.16),
            (walls, cameras, 0.36),
        ):
            valid[tree.query(lines, predicate="dwithin", distance=dist)[0]] = False
        if not allow_blind and np.any(valid):
            lines = sh.linestrings(
                np.stack((back, np.tile(face, (len(back), 1))), axis=1)
            )
            valid[walls.query(lines, predicate="intersects")[0]] = False
        if np.any(valid):
            i = np.flatnonzero(valid)[0]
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
        for value in np.arange(max(dist - 30, 0), min(dist + 30, path.length), 1.25):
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
        pos = clear(np.asarray(samples), 0.39, True)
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


pending = []
for name, width, oneway, line, records in data["roads"]:
    if not records:
        continue
    track = sh.LineString(coords(line))
    for at, code, _, _ in records:
        a = track.interpolate(max(0, at - 0.017))
        b = track.interpolate(min(track.length, at + 0.017))
        n = math.hypot(b.x - a.x, b.y - a.y)
        if n < 0.0001:
            continue
        dx, dz = (b.x - a.x) / n, (b.y - a.y) / n
        origin = track.interpolate(at)
        offset = (
            min(0, -width * 0.5 + 1.79) if oneway else -max(0.98, width * 0.5 - 1.68)
        )
        offset = data["bays"].get(code, offset)
        x, z = stops[code][:2]
        pending.append(
            (
                math.floor(x / 2048),
                math.floor(z / 2048),
                code,
                dx,
                dz,
                origin.x - dz * offset,
                origin.y + dx * offset,
            )
        )
for i, (_, _, *info) in enumerate(sorted(pending, key=lambda e: e[:3])):
    choose(*info)
    if (i + 1) % 500 == 0:
        print(i + 1, stats, flush=True)
print("Stops", len(pending), "views", len(views), stats, flush=True)
if "--check" in sys.argv:
    assert views == data.get("views")
    sys.exit()
assert len(views) > 3000
data["views"] = views
(root / "life.bin").write_bytes(
    gzip.compress(
        json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0
    )
)
