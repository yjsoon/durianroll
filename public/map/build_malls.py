"""Restore selected retail blocks and their stepped upper floors.

Run after build_map.py with the same source snapshot and Shapely 2.1+.
See MALLS.txt for scope, coordinate units, source and licence.
"""

import gzip
import json
import math
import sys
from pathlib import Path
import shapely as sh
from shapely.geometry.polygon import orient

root = Path(__file__).resolve().parent

# game index, OSM object, podium top, upper-floor way ids.
# Some buildings have a single outline, others include several levels of
# detail for the same tower. Never extrude both the coarse and fine versions.
# Reduce a stepped tower's first section to the foot of the next.
sites = [
    (74091, "w48031573", 24, []),  # Bugis+ has a recessed orange crown.
    (74109, "w164882626", 5.8, []),
    (74112, "w172364977", 14, []),
    (74137, "w254815934", 12, []),
    (56854, "w41889431", 26, [320474836]),
    (60539, "w172518499", 24, [160969934]),
    (60537, "w172518492", 24, [319657303]),
    (60540, "w172518503", 22, [539763823, 539763822, 539763821]),
    (60677, "w46515799", 19, [
        539763811, 539763809, 539763810,
        539763808, 539763807, 539763806, 539763805,
        539763800, 539763804, 539763802, 539763801,
    ]),
    (60538, "w172518496", 28.5, [121542055]),
    (64267, "w52236347", 40, []),
    (64279, "w182822197", 24.5, range(1344794478, 1344794484)),
    (64396, "w1557617776", 28.7, [1557617775]),
    (64260, "w41889999", 43.5, []),
    (67276, "w539767937", 26, [372072222, 372072223]),
    (74411, "w39487263", 30, [172364973, 172364974, 172364975]),
    (77633, "w303311927", 14, [742205649, 742205650, 743776028,
                                            743776029, 743776031, 743776034, 743776035]),
    (57079, "w161136289", 17.9, range(539770394, 539770402)),
    (53023, "w172117296", 15.5, [509205039]),
    (34546, "w167472305", 36, []),
    (105775, "w44348658", 29, []),
    (24815, "w118994815", 24, [445015400]),
    (15989, "r13156866", 24.6, [368005256]),
    (15977, "w158234014", 24, []),
    (9755, "r21400876", 14, [*range(463191756, 463191768), 463191769]),
    (102630, "w427563005", 12.8, []),
    (121673, "w166194030", 19.5, [320763916, 320763917]),
    (87551, "w174035941", 33, []),
    (101640, "w32774292", 19.5, []),
]


def data(key):
    with gzip.open(root / (key + ".bin")) as f:
        return json.load(f)


def find_rows(source):
    raw = source / "public" / "island"
    wanted = {key for _, key, *_ in sites}
    wanted.update(f"w{n}" for *_, parts in sites for n in parts)
    rows = {}
    for x, z, *_ in json.loads((raw / "index.json").read_text())["tiles"]:
        with gzip.open(raw / "t" / f"{x}_{z}.gz") as f:
            for b in json.load(f).get("b", []):
                key = b["id"]
                if key not in wanted:
                    continue
                p = b["p"]
                plan = sh.Polygon([(x * 512 + u / 10, z * 512 + v / 10)
                                   for u, v in zip(p[::2], p[1::2])])
                assert key not in rows and plan.is_valid, key
                rows[key] = (plan, b["h"], b.get("m", 0), b.get("n", ""))
    assert rows.keys() == wanted, wanted - rows.keys()
    return rows


def build(source):
    sky = data("sky")["sky"]
    rows = find_rows(source)
    # Recover standalone tower ids geometrically so the game can omit the
    # superimposed generic model and collect all parts in the same frame.
    by_centre = {}
    for i, (x, z, *_) in enumerate(sky):
        by_centre.setdefault((x, z), []).append(i)
    keys = {tuple(sky[i][:2]) for i, *_ in sites}
    keys.update(tuple(round(v) for v in sh.get_coordinates(p.envelope.centroid)[0])
                for p, *_ in rows.values())
    mapped = {i: sh.Polygon(list(zip(p[::2], p[1::2])))
              for key in data("overview")["chunks"] for _, _, _, p, i in data(key)["b"]
              if (sky[i][0], sky[i][1]) in keys}
    result = {}
    for i, key, base, parts in sites:
        cx, cz = sky[i][:2]
        outline, top, _, name = rows[key]
        assert mapped[i].equals_exact(outline, 0.001), (i, key)

        def coords(shape):
            return [round((c - origin) * 100) for p in orient(shape, sign=-1).exterior.coords[:-1]
                    for c, origin in zip(p, (cx, cz))]

        levels, merged = [], []
        for n in parts:
            way = "w" + str(n)
            poly, high, low, label = rows[way]
            for j in by_centre.get(tuple(round(v) for v in sh.get_coordinates(poly.envelope.centroid)[0]), []):
                if j != i and j in mapped and mapped[j].equals_exact(poly, 0.001):
                    merged.append(j)
            # Centimetre snapping removes spurious spikes at near-coincident
            # exterior walls. A visible wing is always supported by the base.
            p = sh.intersection(poly, outline, grid_size=0.01).simplify(0.04)
            p = max(sh.get_parts(p), key=lambda v: v.area)
            assert p.area > 0.97 * poly.area and not p.interiors, way
            # Join lifts and roof caps across gaps in the source heights.
            # Include all shorter sections beneath, independent of row order.
            below = [rows["w" + str(q)] for q in parts]
            support = max([base] + [h for shape, h, *_ in below
                                   if h < high and (shape & p).area > p.area * 0.6])
            levels.append([way, max(base, min(support, low)), high, coords(p), label])
        if i == 74091:
            # Long rear volume parallel to Queen Street. The source maps
            # a single outline. Recess the upper rectangle from that edge.
            points = list(outline.exterior.coords)
            a, b = max(zip(points, points[1:]), key=lambda e: math.dist(*e))
            w = math.dist(a, b)
            u, v = (b[0] - a[0]) / w, (b[1] - a[1]) / w
            rear = sh.Polygon([(a[0] + u * d + v * t, a[1] + v * d - u * t)
                               for d, t in [(2, 0.6), (w-2, 0.6), (w-2, 33), (2, 33)]])
            levels.append(["rear", base, top, coords(outline & rear), ""])
        result[i] = dict(key=key, name=name, x=cx, z=cz, base=base, merged=merged,
                         ring=coords(outline), levels=levels)
    return result


def orchard(source):
    # A single authored landmark has four separate contact surfaces.
    # Keep each step in local decimetres relative to the game's ION pivot.
    keys = dict(base="w539668178", upper="w539668179", canopy="w539668177", tower="w231917896")
    with gzip.open(source / "public/island/t/-6_-5.gz") as f:
        parts = {b["id"]: b for b in json.load(f)["b"] if b.get("pr") == "w231917869"}
    assert parts.keys() == set(keys.values())
    output = {}
    for name, key in keys.items():
        b = parts[key]
        pairs = [[x - 3990, z - 4650] for x, z in zip(b["p"][::2], b["p"][1::2])]
        if pairs[0] == pairs[-1]:
            pairs.pop()
        ring = sh.Polygon(pairs)
        assert ring.is_valid and not sh.is_ccw(ring.exterior)
        output[name] = dict(key=key, low=b.get("m", 0), high=b["h"], ring=pairs)
    return output


if __name__ == "__main__":
    source = Path(sys.argv[1])
    plans = build(source)
    ion = root.parents[1] / "src" / "orchard.json"
    ion.write_text(json.dumps(orchard(source), separators=(",", ":")) + "\n")
    target = root.parents[1] / "src" / "mall-plans.json"
    target.write_text(json.dumps(plans, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(plans), "sites,", sum(len(p["levels"]) for p in plans.values()), "sections,",
          [n for p in plans.values() for n in p["merged"]], "integrated")
