"""Build daytime walking and wildlife corridors for Durian Roll.

Run with Python 3.11+, Shapely 2.1+, NumPy and pyosmium. See HABITATS.txt
for the input names, licences and assumptions. No game data is randomised
per request. Clock, poses and occupations are decided by the game.
"""

import argparse
import json
import gzip
import math
import time
import subprocess
from pathlib import Path
from collections import Counter, defaultdict

import numpy as np
import osmium
import shapely as sh

from build_grounds import (
    root,
    src,
    raw,
    read,
    project,
    pairs,
    clean,
    layer,
    tile,
    name,
    dm,
    encode,
    survey,
    rect,
)


class Places(osmium.SimpleHandler):
    """Only aggregated land-use hints leave this converter."""

    def __init__(self):
        super().__init__()
        self.venues = defaultdict(list)

    @staticmethod
    def category(tags):
        if tags.get("leisure") == "dog_park":
            return "run"
        if tags.get("shop") == "mall":
            return "mall"
        if tags.get("amenity") in (
            "restaurant",
            "cafe",
            "hawker_centre",
            "fast_food",
            "food_court",
        ):
            return "eat"
        return ""

    def node(self, n):
        if (k := self.category(n.tags)) and n.location.valid():
            self.venues[k].append((n.location.lon, n.location.lat))

    def way(self, w):
        if k := self.category(w.tags):
            coords = [
                (n.location.lon, n.location.lat) for n in w.nodes if n.location.valid()
            ]
            if coords:
                self.venues[k].append(np.mean(coords, axis=0))


def polys(t, c):
    if t not in ("Polygon", "MultiPolygon"):
        return
    for rings in ([c] if t == "Polygon" else c):
        yield clean(sh.Polygon(project(rings[0]), [project(h) for h in rings[1:]]))


def contexts(folder):
    rules = defaultdict(list)
    for t, c, p in raw(folder / "mall_links.geojson"):
        key = p["CLASSIFCTN"].strip()
        rules[
            "shops" if key == "MALL" else "river" if key == "PROMENADE" else "link"
        ].extend(polys(t, c))
    for t, c, p in raw(folder / "all_exits.geojson"):
        rules["mrt"].append(sh.Point(project(c)))
    for t, c, p in raw(folder / "nature_plan.geojson"):
        rules["protected"].extend(polys(t, c))
    for t, c, p in raw(folder / "nparks_reserves.geojson"):
        rules["protected" if p["N_RESERVE"] else "park"].extend(polys(t, c))
    for t, c, p in raw(folder / "park_facilities.geojson"):
        typ = p["CLASS"]
        pos = sh.Point(project(c))
        if typ == "DOG-AREA":
            rules["run"].append(pos)
        if typ in (
            "PLAYGROUND",
            "FITNESS AREA",
            "ALLOTMENT GARDEN",
            "BBQ PIT",
            "SHELTER",
            "DRINKING FOUNTAIN",
            "BICYCLE RENTAL SHOP",
            "JETTY",
        ):
            rules["park"].append(pos)
        if typ in ("BBQ PIT", "F&B"):
            rules["eat"].append(pos)
    for t, c, p in raw(folder / "park_shops.geojson"):
        if p.get("TYPE") == "F&B":
            rules["eat"].append(sh.Point(project(c)))
    for t, c, p in raw(folder / "URA-landuse-2025.geojson"):
        land = p["LU_DESC"]
        if land.startswith("RESIDENTIAL") or land == "COMMERCIAL & RESIDENTIAL":
            rules["homes"].extend(polys(t, c))
        if land == "PARK":
            rules["park"].extend(polys(t, c))
        if "COMMERCIAL" in land or land == "HOTEL":
            rules["shopfront"].extend(polys(t, c))
        if land in (
            "BUSINESS 2",
            "BUSINESS 1",
            "BUSINESS PARK",
            "PORT / AIRPORT",
            "UTILITY",
        ):
            rules["factory"].extend(polys(t, c))
    return rules


def align(folder, pbf):
    places = Places()
    places.apply_file(str(pbf), locations=True)
    kinds = contexts(folder)
    print("OSM features", {k: len(v) for k, v in places.venues.items()})
    for k, coords in places.venues.items():
        for point in sh.points(project(coords)):
            # A park facility and a mapped dog run may coincide. This
            # catchment is boolean even if a place has multiple entrances.
            if k != "run" or not any(p.distance(point) < 62 for p in kinds[k]):
                kinds[k].append(point)
    life = read("life")
    for x, z, *_ in life["centres"]:
        kinds["hawker"].append(sh.Point(x, z))
    for x, z, *_ in life["stops"]:
        kinds["stop"].append(sh.Point(x, z))
    for n, w, one, p, *_ in life["roads"]:
        if n in (
            "Orchard Road",
            "Orchard Turn",
            "Orchard Link",
            "Orchard Boulevard",
            "Somerset Road",
            "Grange Road",
            "Scotts Road",
            "Bideford Road",
            "Orchard View",
        ):
            kinds["orchard"].append(sh.LineString(pairs(p)))
    for p in read("overview")["water"]:
        kinds["blue"].append(sh.LineString(pairs(p)))
    for n, a, p, *_ in layer("neighbourhoods"):
        if a == "Orchard" or n in (
            "Orchard",
            "Somerset",
            "Tanglin",
            "Dhoby Ghaut",
            "Cairnhill",
            "One Tree Hill",
            "Institution Hill",
        ):
            kinds["central"].append(clean(sh.Polygon(pairs(p))))
    print("Hints", {k: len(v) for k, v in kinds.items()})
    return kinds


# Keep the population data tightly aligned with the static location
# surfaces. Encode only short safe stretches. A route is an axis, not
# a random point in a block. Never walk through a building at a bend.
def walks(folder):
    trails = {}
    reserve = {"MACRITCHIE", "BUKIT TIMAH", "WINDSOR NATURE PARK"}
    groups = defaultdict(list)
    for t, c, p in raw(folder / "public_tracks.geojson"):
        if (
            p["ALLOW_WALKING"] != "Y"
            or p["TYPE"] not in ("Footpath", "Boardwalk/Trail")
            or p.get("AMA_CATEGORY") == "Road Crossings"
            or str(p.get("PARK")).upper().strip() in reserve
        ):
            continue
        park = p.get("PARK") or ""
        for points in ([c] if t == "LineString" else c):
            line = sh.LineString(project(points))
            if line.length > 0.5:
                style = (
                    4
                    if p["TYPE"] == "Boardwalk/Trail"
                    else 3 if p["PARK_TYPE"] == "Park Connector" else 2
                )
                groups[(park, style)].append(line)
    for (park, style), lines in groups.items():
        joined = sh.line_merge(sh.MultiLineString(lines))
        for p in sh.get_parts(joined):
            cut = sh.simplify(p, 0.31, preserve_topology=False)
            if cut.length >= 3.0:
                trails[cut.wkb] = (cut, style)
    return sorted(trails.values(), key=lambda pair: pair[0].wkb)


def static_areas():
    land, wet, hard, foot = [], [], [], []
    overview = read("overview")
    land.extend(clean(sh.Polygon(pairs(r))) for r in overview["land"])
    wet.extend(clean(sh.Polygon(pairs(r))) for r in overview["water"])
    life = read("life")
    for n, w, one, p, *_ in life["roads"]:
        hard.append(sh.LineString(pairs(p)).buffer(w * 0.5 + 0.05, quad_segs=2))
    for key in sorted(overview["chunks"]):
        chunk = read(key)
        hard.extend(clean(sh.Polygon(pairs(p))) for _, _, _, p, i in chunk["b"])
        for w, n, p in chunk["r"]:
            if w >= 2.5 and len(p) >= 4:
                hard.append(sh.LineString(pairs(p)).buffer(w * 0.48, quad_segs=2))
    for key in sorted(survey):
        detail = read("streets/" + key)
        for p, *holes in detail["rd"]:
            hard.append(clean(sh.Polygon(pairs(p), [pairs(h) for h in holes])))
        hard.extend(sh.Polygon(pairs(p)) for p in detail["shelter"] if len(p) >= 6)
        hard.extend(sh.LineString(pairs(p)) for p in detail["rail"] if len(p) >= 4)
        foot.extend(sh.LineString(pairs(p)) for p in detail["foot"] if len(p) >= 4)
    for key in layer("grounds"):
        offset = np.asarray(key.split("_"), float) * 2048
        yards = read("grounds/" + key)
        for ty, width, *p in yards.get("w", ()):
            if len(p) >= 4:
                foot.append(sh.LineString(pairs(p) / 10 + offset))
        for u, v, *_ in yards.get("l", ()):
            hard.append(
                sh.Point(offset + np.array([u, v]) / 10).buffer(1.16, quad_segs=2)
            )
    return (land, wet, hard, foot)


def obstacles():
    # Keep a separate index for tree trunks and fixtures that are allowed
    # to stand on paving but should never sit in a pedestrian's path.
    fixtures = []
    for key, records in read("greenery").items():
        base = np.array(key.split("_"), float) * 256
        fixtures.extend(sh.points(np.asarray(records).reshape(-1, 5)[:, :2] + base))
    for key in layer("grounds"):
        off = np.array(key.split("_"), float) * 2048
        yard = read("grounds/" + key)
        for u, v, h, l, w, *_ in yard.get("l", ()):
            fixtures.append(
                rect(off + np.array([u, v]) * 0.1, h * 0.001, l * 0.1, w * 0.1)
            )
        for u, v, *_ in yard.get("t", ()):
            fixtures.append(sh.Point(off + np.array([u, v]) * 0.1))
        for u, v, k, h, *_ in yard.get("g", ()):
            centre = off + np.array([u, v]) * 0.1
            fixtures.append(
                sh.Point(centre)
                if k not in (32, 33, 72, 73, 74, 75)
                else rect(centre, h * 0.001, 1.54, 0.74)
            )
    for _, x, z, h, w, *_ in read("shops"):
        fixtures.append(rect([x, z], h, w + 0.24, 1.44))
    for a in layer("mrt")["gates"]:
        fixtures.append(sh.Point(a[2] / 10, a[3] / 10).buffer(3.5, quad_segs=3))
    for key in sorted(survey):
        detail = read("streets/" + key)
        fixtures.extend(sh.Point(x, z) for x, z, *_ in detail["bollard"])
    return {"fixtures": fixtures}


def build(source, pbf, cache=None):
    def prepare(name, fn):
        dest = cache / (name + ".json.gz") if cache else None
        if dest and dest.is_file():
            tables = json.load(gzip.open(dest))
            return {k: list(sh.from_wkb(v)) for k, v in tables.items()}
        before = time.monotonic()
        result = fn()
        if dest:
            with gzip.open(dest, "wt", compresslevel=1) as f:
                json.dump(
                    {k: list(sh.to_wkb(v, hex=True)) for k, v in result.items()}, f
                )
        print(
            name,
            [(k, len(v)) for k, v in result.items()],
            round(time.monotonic() - before, 1),
            "s",
            flush=True,
        )
        return result

    hints = prepare("hints", lambda: align(source, pbf))
    parks = walks(source)
    print(
        "NParks walks",
        len(parks),
        int(sum(w.length for w, k in parks)),
        "m",
        flush=True,
    )
    floor = prepare(
        "floor", lambda: dict(zip(("land", "wet", "hard", "foot"), static_areas()))
    )
    floor.update(prepare("fixtures", obstacles))
    # The lowest storey of a bespoke mesh can differ from the ordinary
    # streamed footprint or extend under an arcade. Reuse game-space plans.
    sites = json.loads(
        subprocess.check_output(
            ["node", "--import", "tsx", "walk-bounds.ts"], cwd=src.parent
        )
    )
    forms = [clean(sh.Polygon(p)) for p in sites["polygons"]]
    forms.extend(sh.Point(x, z).buffer(r, quad_segs=12) for x, z, r in sites["discs"])
    forms.extend(rect([x, z], h, l, w) for x, z, h, l, w in sites["boxes"])
    floor["hard"].extend(forms)
    return hints, parks, floor


# Candidate streams. The game can reconstruct actual occupied
# corridors from these few coordinates on an active pavement tile.
def candidates(parks):
    lines = []
    markers = []
    for key in sorted(survey):
        for p in read("streets/" + key)["foot"]:
            if len(p) >= 4:
                lines.append(sh.LineString(pairs(p)))
                markers.append(0)
    # Resident approaches do not all have a matching LTA public path.
    for key in layer("grounds"):
        offset = np.array(key.split("_"), float) * 2048
        for ty, w, *p in read("grounds/" + key).get("w", ()):
            if ty == 0 and len(p) >= 4:
                lines.append(sh.LineString(pairs(p) * 0.1 + offset))
                markers.append(1)
    for line, style in parks:
        lines.append(line)
        markers.append(style)
    lengths = sh.length(lines)
    counts = np.maximum(1, np.rint(lengths / 21)).astype(int)
    counts[lengths < 5.4] = 0
    tag = np.repeat(np.arange(len(lines)), counts)
    length = lengths[tag] / counts[tag]
    flags = np.array(markers)[tag]
    mid = (np.arange(len(tag)) - (np.cumsum(counts) - counts)[tag] + 0.5) * length
    a = np.asarray(lines)[tag]
    extent = np.minimum(12, length * 0.49)

    def xy(f):
        return sh.get_coordinates(sh.line_interpolate_point(a, mid + extent * f))

    pt, q, centre = xy(-1), xy(1), xy(0)
    error = np.linalg.norm((pt + q) * 0.5 - centre, axis=1)
    # Trim around a corner rather than letting an actor go diagonally
    # across the kerb. Recompute with the new extent on the whole path.
    for _ in range(2):
        far = error > 0.78
        if not far.any():
            break
        extent[far] *= 0.58
        for sign, pts in [(-1, pt), (1, q)]:
            pts[far] = sh.get_coordinates(
                sh.line_interpolate_point(a[far], mid[far] + sign * extent[far])
            )
        error = np.linalg.norm((pt + q) * 0.5 - centre, axis=1)
    first = np.round(pt, 1)
    last = np.round(q, 1)
    ok = (np.linalg.norm(last - first, axis=1) > 4.4) & (error < 1.12)
    routes = sh.linestrings(np.stack([first[ok], last[ok]], axis=1))
    print("Routes", len(tag), len(routes), Counter(flags[ok].tolist()), flush=True)
    return routes, flags[ok]


def within(tree, geo, dist):
    hits = tree.query(geo, predicate="dwithin", distance=dist)[0]
    result = np.zeros(len(geo), bool)
    result[hits] = True
    return result


def assess(routes, flags, ground):
    floor = {k: sh.STRtree(g) for k, g in ground.items()}
    local = sh.centroid(routes)
    valid = within(floor["land"], local, 0)
    valid &= ~within(floor["wet"], routes, 0.7)
    # Keep edge spawns away from the carriageway, outside houses, and
    # clear of the foot of railings even during the return leg.
    hard = floor["hard"]
    zones = sh.get_coordinates(local)
    valid &= ~(
        (zones[:, 0] > -2680)
        & (zones[:, 0] < -2500)
        & (zones[:, 1] > -92)
        & (zones[:, 1] < 98)
    )
    safe = within(hard, routes, 0.79) | within(floor["fixtures"], routes, 0.94)
    short = sh.linestrings(
        np.stack(
            [
                sh.get_coordinates(
                    sh.line_interpolate_point(routes, t, normalized=True)
                )
                for t in (0.23, 0.77)
            ],
            axis=1,
        )
    )
    adjust = safe & ~within(hard, short, 0.75) & ~within(floor["fixtures"], short, 0.86)
    routes[adjust] = short[adjust]
    valid &= ~safe | adjust
    valid &= sh.length(routes) > 4.1
    print(
        "passable candidates",
        int(np.sum(valid)),
        "shortened",
        int(np.sum(adjust)),
        flush=True,
    )
    return routes[valid], flags[valid], floor


def plazas(routes, flags, hints, trees):
    # Orchard's mall aprons are broad. A single survey centreline in the
    # middle gives an implausible queue. Look beside busy runs of path for
    # enough space to take a parallel route or walk diagonally to a shop.
    centres = sh.centroid(routes)
    in_core = within(sh.STRtree(hints["central"]), centres, 50)
    close = within(sh.STRtree(hints["orchard"]), centres, 61)
    access = within(sh.STRtree(hints["mrt"] + hints["hawker"]), centres, 48)
    use = ((in_core & close) | access) & (sh.length(routes) > 8.5) & (flags == 0)
    segments = routes[use]
    whole = sh.get_coordinates(segments).reshape(-1, 2, 2)
    vec = whole[:, 1] - whole[:, 0]
    norm = (
        np.stack([-vec[:, 1], vec[:, 0]], axis=1) / np.linalg.norm(vec, axis=1)[:, None]
    )
    variants = []
    for left, right in ((2.9, 3.9), (-3.9, -2.9), (6.5, 6.1), (-6.1, -6.5)):
        pts = whole + norm[:, None] * np.array([left, right])[None, :, None]
        variants.append(sh.linestrings(np.round(pts, 1)))
    candidates = np.concatenate(variants)
    patches = []
    focus = sh.STRtree(candidates)
    for key in layer("footways"):
        base = np.array(key.split("_"), float) * 2048
        if not len(focus.query(sh.box(*base, *(base + 2048)))):
            continue
        for kind, p, *holes in read("footways/" + key):
            if kind not in (3, 5):
                continue
            area = clean(
                sh.Polygon(
                    pairs(p) * 0.1 + base, [pairs(h) * 0.1 + base for h in holes]
                )
            )
            if area.area >= 15 and len(focus.query(area)):
                patches.append(area)
    # Adjacent plaza tiles may meet on the same stretch of paving. Let
    # them share walkers while maintaining a half-metre safety margin.
    patches = sh.get_parts(sh.union_all(patches, grid_size=0.1))
    patches = sh.STRtree(sh.buffer(patches, -0.57, quad_segs=2))
    valid = np.unique(patches.query(candidates, predicate="covered_by")[0])
    candidates = candidates[valid]
    obstacles = within(trees["hard"], candidates, 0.94) | within(
        trees["fixtures"], candidates, 0.94
    )
    obstacles |= within(trees["wet"], candidates, 1.1)
    obstacles |= within(sh.STRtree(routes), candidates, 1.52)
    candidates = candidates[~obstacles]
    selected = []
    seen = sh.STRtree(candidates)
    for i, g in enumerate(candidates):
        if not any(
            idx < i for idx in seen.query(g, predicate="dwithin", distance=1.48)
        ):
            selected.append(g)
    print("Plaza routes", len(selected), flush=True)
    if not selected:
        return routes, flags
    return np.append(routes, selected), np.append(flags, np.full(len(selected), 5))


def classify(hints, routes, flags):
    trees = {k: sh.STRtree(v) for k, v in hints.items()}
    centres = sh.centroid(routes)
    scale = {
        "shops": 24,
        "river": 18,
        "link": 18,
        "mrt": 62,
        "protected": 2.4,
        "park": 24,
        "eat": 39,
        "run": 78,
        "homes": 35,
        "shopfront": 23,
        "factory": 35,
        "mall": 116,
        "hawker": 78,
        "stop": 24,
        "orchard": 55,
        "blue": 35,
        "central": 70,
    }
    near = {k: within(trees[k], centres, d) for k, d in scale.items()}
    near["orchard"] &= near["central"]
    near["park"] |= ((flags > 1) & (flags < 5)) | near["run"]
    near["nest"] = near["park"] & near["homes"]
    near["shore"] = (near["river"] | near["blue"]) & (~near["factory"])
    near["busy"] = near["mrt"] | near["shops"] | near["mall"] | near["hawker"]
    near["centre"] = near["busy"] & (
        near["mrt"] | near["shopfront"] | near["central"] | near["hawker"]
    )
    near["quiet"] = near["factory"] & ~(
        near["mrt"] | near["mall"] | near["hawker"] | near["park"]
    )
    print("Routes near", {k: int(np.sum(v)) for k, v in near.items()}, flush=True)
    return near


# Daytime scene. Directions, crowd clothing, animal walks and poses
# are procedural, not surveillance, sighting or ridership statistics.
(
    STREET,
    ESTATE,
    GARDEN,
    OUTLET,
    DINING,
    STATION,
    ORCHARD,
    INDUSTRIAL,
    RESERVE,
    DOGPARK,
    SHORE,
) = range(11)
# One group per segment. Groups occupy different schedules, feet and
# lateral offsets. The actual animal model is selected in the client.
NONE, CAT, DOG, PIGEONS, MYNAS, FOWL, OTTERS, PUPS = range(8)


def make(routes, flags, near):
    starts = sh.get_coordinates(sh.get_point(routes, 0))
    ends = sh.get_coordinates(sh.get_point(routes, -1))
    centres = (starts + ends) * 0.5
    lengths = np.linalg.norm(ends - starts, axis=1)
    rnd = np.random.default_rng(728619)
    street = np.select(
        [
            near["protected"],
            near["orchard"],
            near["run"],
            near["hawker"],
            near["mrt"],
            near["centre"],
            near["shore"],
            near["park"],
            near["busy"] | near["shopfront"] | near["link"],
            near["quiet"],
            near["homes"],
        ],
        [
            RESERVE,
            ORCHARD,
            DOGPARK,
            DINING,
            STATION,
            OUTLET,
            SHORE,
            GARDEN,
            OUTLET,
            INDUSTRIAL,
            ESTATE,
        ],
        default=STREET,
    )
    # metres of walkable route per pedestrian by area
    interval = np.take([30.0, 29.0, 26.0, 11.3, 7.7, 7.4, 3.75, 96, 45, 13, 19], street)
    freq = lengths / interval
    freq[flags == 1] *= 0.47
    freq[flags == 5] *= 0.52
    # Account for parallel lines on wide pavements and overlaid
    # footpath sources. Even under a dense canopy there is space to roll.
    crowd = np.floor(freq + rnd.random(len(routes))).astype(int)
    crowd = np.clip(crowd, 0, 6)
    # An occasional pair of shoppers taking a short station approach.
    social = near["centre"] | near["orchard"]
    crowd[social & (crowd == 1) & (lengths > 9) & (rnd.random(len(routes)) < 0.3)] = 2
    lively = near["orchard"] & ~near["protected"]
    # Concentrate wildlife in clusters around real places in the city.
    # Avoid putting pets into a protected nature reserve.
    creatures = np.zeros(len(routes), int)
    can_pet = ~(near["protected"] | near["quiet"])
    habitat = np.select([flags == 5, flags == 1], [0, 0.6], default=1.0)

    def seed(species, rate):
        chance = rnd.random(len(routes)) < rate * (lengths / 20) * habitat
        creatures[(creatures == 0) & chance] = species

    seed(PUPS, 0.51 * near["run"] * can_pet)
    seed(OTTERS, 0.045 * near["blue"] * near["shore"] * (~near["protected"]) * ~lively)
    seed(
        FOWL,
        (0.078 * near["nest"] + 0.020 * near["park"] + 0.009 * near["homes"])
        * (~near["busy"])
        * can_pet
        * ~lively,
    )
    feed = np.select(
        [near["hawker"], near["eat"], near["mrt"], near["park"], near["stop"]],
        [0.45, 0.20, 0.115, 0.085, 0.07],
        default=0.022,
    )
    feed[near["protected"] | near["quiet"]] = 0
    seed(MYNAS, 0.61 * feed)
    seed(PIGEONS, 0.50 * feed)
    seed(
        DOG,
        can_pet
        * np.select(
            [near["run"], near["park"], near["homes"], lively],
            [0.33, 0.089, 0.035, 0.016],
            default=0.01,
        ),
    )
    seed(
        CAT,
        can_pet
        * np.select(
            [lively, near["hawker"], near["homes"], near["eat"]],
            [0.005, 0.055, 0.031, 0.013],
            default=0.004,
        ),
    )
    result = defaultdict(list)
    # De-duplicate routes without deleting the more prominent social
    # hotspots when two sources both map the same footpath.
    recent = {}
    totals = Counter()
    encounters = Counter()
    big = Counter()
    accepted = 0
    distance_limit = {PUPS: 21, OTTERS: 115, FOWL: 42, CAT: 34, PIGEONS: 22, MYNAS: 19}
    ranges = defaultdict(list)
    for i in np.argsort(-(crowd + (creatures > 0) * 3 + (flags >= 2)), kind="stable"):
        group = int(creatures[i])
        people = int(crowd[i])
        if not group and not people:
            continue
        mid = centres[i]
        key = tile(mid)
        part = name(key)
        if part not in survey:
            continue
        a, b = (int(v // 4.4) for v in mid)
        if any(
            math.dist(other, mid) < min(4.4 if flags[i] != 5 else 2.38, limit)
            for u in (a - 1, a, a + 1)
            for v in (b - 1, b, b + 1)
            for other, limit in recent.get((u, v), ())
        ):
            continue
        # Keep a family together, separated from the next family of
        # the same species. Tighter groups of dogs occur at dog runs.
        if group in distance_limit:
            distance = distance_limit[group]
            ii, jj = (int(v // distance) for v in mid)
            if any(
                math.dist(other, mid) < distance
                for u in (ii - 1, ii, ii + 1)
                for v in (jj - 1, jj, jj + 1)
                for other in ranges.get((group, u, v), ())
            ):
                group = NONE
                if not people:
                    continue
            else:
                ranges[group, ii, jj].append(mid)
        recent.setdefault((a, b), []).append((mid, 2.38 if flags[i] == 5 else 4.4))
        if group == DOG:
            people = max(people, 1)
        if group == PUPS:
            people = max(people, 2)
        info = int(street[i])
        encoded = people + group * 8 + info * 64 + int(flags[i]) * 1024
        result[part].extend([*dm(key, [starts[i], ends[i]]), encoded])
        totals[info] += people
        encounters[group] += 1
        big[part] += people
        accepted += 1
    print(
        "Walkers by context",
        dict(sorted(totals.items())),
        sum(totals.values()),
        "groups",
        dict(sorted(encounters.items())),
        "paths",
        accepted,
        "densest",
        big.most_common(5),
        flush=True,
    )
    return result


def paint_paths(parks, trees):
    # NParks also tracks previously absent connectors, paths and boardwalks.
    # Keep paint off the road and leave the more precise estate and LTA
    # paving intact. Split discontinuous runs even if their endpoints meet.
    records = defaultdict(list)
    pts, ids = sh.get_coordinates(
        sh.segmentize([line for line, style in parks], 5.4), return_index=True
    )
    pts = np.round(pts, 1)
    valid = ids[1:] == ids[:-1]
    # Give inter-record gaps zero length before the spatial queries.
    # Otherwise a gap can have a bounding box covering all of Singapore.
    end = np.where(valid[:, None], pts[1:], pts[:-1])
    segments = sh.linestrings(np.stack([pts[:-1], end], axis=1))
    valid &= sh.length(segments) > 0.05
    middle = sh.centroid(segments)
    valid &= within(trees["land"], middle, 0)
    valid &= ~within(trees["wet"], segments, 0.75)
    valid &= ~within(trees["hard"], segments, 0.85)
    # Test the midpoint as overlapping ends alone should not make a gap.
    valid &= ~within(trees["foot"], middle, 1.09)
    total = Counter()
    i = 0
    while i < len(valid):
        if not valid[i]:
            i += 1
            continue
        j = i + 1
        while j < len(valid) and valid[j] and ids[j] == ids[i] and j - i < 12:
            j += 1
        path = sh.simplify(sh.LineString(pts[i : j + 1]), 0.09, preserve_topology=False)
        if path.length >= 0.94:
            key = tile(pts[(i + j) // 2])
            part = name(key)
            if part in survey:
                style = parks[ids[i]][1]
                records[part].append([style, *dm(key, sh.get_coordinates(path))])
                total[style] += path.length
        i = j
    print(
        "New paths",
        sum(len(v) for v in records.values()),
        {k: round(v) for k, v in total.items()},
        "m",
        flush=True,
    )
    return records


def compile_map(layers):
    hints, parks, floor = layers
    routes, flags = candidates(parks)
    routes, flags, trees = assess(routes, flags, floor)
    routes, flags = plazas(routes, flags, hints, trees)
    near = classify(hints, routes, flags)
    routes = make(routes, flags, near)
    paint = paint_paths(parks, trees)
    blocks = defaultdict(dict)
    for key in sorted(survey):
        i, j = map(int, key.split("_"))
        region = name(((i + 2) // 4, (j + 1) // 4))
        blocks[region][key] = {"c": routes.get(key, []), "p": paint.get(key, [])}
    return blocks


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("pbf", type=Path)
    parser.add_argument(
        "--cache",
        type=Path,
        help="Optional local geometry scratch folder. Use a new directory after changing inputs.",
    )
    args = parser.parse_args()
    if args.cache:
        args.cache.mkdir(parents=True, exist_ok=True)
    layers = build(args.source, args.pbf, args.cache)

    result = compile_map(layers)
    output = root / "habitats"
    output.mkdir(exist_ok=True)
    sizes = []
    for key, block in result.items():
        blob = encode(block)
        (output / (key + ".bin")).write_bytes(blob)
        sizes.append(len(blob))
    print(
        "Packs", len(sizes), "max", max(sizes), "total", sum(sizes), "bytes", flush=True
    )
