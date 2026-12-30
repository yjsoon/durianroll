#!/usr/bin/env python3
"""Build Durian Roll map assets from fly-around-sg's 2026-12-21 source data.
Run: python build_map.py path/to/fly-around-sg public/map
Requires Python 3.10+, Shapely 2.1 or later. See CREDITS.txt.
"""

from __future__ import annotations
import argparse, collections, gzip, json, math, pathlib
import shapely as shp
from shapely.geometry.polygon import orient
from shapely.ops import split

CUSTOM = set("""
r21297472 w256163011 w256163012 w46595395 w261191086 w827855854 w116800998
w116801004 w172307471 w172307472 w827847308 w827847309 w230082125 w51761904
r7227092 r7227093 r7227094 w171142595 w171142597 w172288947 w172288948 w172288950
w172288952 w172288953 w172288955 w172288956 w172288958 w172288975 w572839866
w572839870 w572839873 w572839881 w681693637 w744520551 w744528858 w743758480
w743758495 w173010406 w182827369 w231917869 w97585681 w97585687 w97585679
w97585684 w97585685 w97585682 w97585683 w325836609 w155990076 w685610171
w1165450372 w1165450373 w1165450374 w47298635 w45098520 w426110731 w155980025
""".split())
CUSTOM.update(f"r{r}-{n}" for r in [4714989, 4714990] for n in range(8))
GREEN = {
    "grass",
    "park",
    "garden",
    "golf_course",
    "pitch",
    "scrub",
    "mangrove",
    "wood",
    "wetland",
    "cemetery",
}
WATER = {"water", "river", "canal", "dock"}
SKIP_ROADS = {"steps", "footway", "cycleway", "track", "path", "bridleway", "crossing"}
ISLANDS = {
    0: "Singapore",
    1: "Pulau Tekong",
    2: "Jurong Island",
    3: "Pulau Ubin",
    4: "Sentosa",
    6: "Pulau Semakau",
    7: "Pulau Sudong",
    8: "Pulau Busing",
    9: "Pulau Bukom",
    10: "Pulau Brani",
    11: "Pulau Senang",
    12: "Pulau Pawai",
    13: "Lazarus Island",
    14: "Pulau Sebarok",
    15: "St John’s Island",
    16: "Pulau Seletar",
    17: "Coney Island",
    23: "Kusu Island",
    25: "Big Sister’s Island",
    27: "Pulau Tekukor",
    29: "Little Sister’s Island",
    40: "Pulau Jong",
}


def clean_ring(r):
    # Repair a handful of self-touching edges introduced by source quantisation.
    g = shp.Polygon(zip(r[::2], r[1::2]))
    if g.is_valid:
        return r
    g = max(shp.get_parts(g.buffer(0)), key=lambda p: p.area)
    return [u for pt in orient(g, sign=-1).exterior.coords[:-1] for u in pt]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=pathlib.Path)
    p.add_argument("output", type=pathlib.Path)
    args = p.parse_args()
    raw = args.source / "public" / "island"
    out = args.output
    out.mkdir(exist_ok=True, parents=True)

    def write(name, d):
        target = out / (name + ".bin")
        target.write_bytes(
            gzip.compress(
                json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode(),
                compresslevel=8,
                mtime=0,
            )
        )

    # Reading is ordered by the original tile index so IDs remain stable on rebuild.
    index = json.loads((raw / "index.json").read_text())
    chunks = collections.defaultdict(
        lambda: {"b": [], "a": [], "r": [], "l": [], "t": []}
    )

    def bucket(x, z):
        return chunks[f"{math.floor(x/2048)}_{math.floor(z/2048)}"]

    sky = []
    land = []
    water = []
    green = []
    found = set()
    seen = set()
    countR = 0
    lamps = set()
    trees = {}
    for i, j, *_ in index["tiles"]:
        t = json.load(gzip.open(raw / "t" / f"{i}_{j}.gz"))
        x0 = i * 512
        z0 = j * 512

        def coords(r):
            return [(x0 + u / 10, z0 + v / 10) for u, v in zip(r[::2], r[1::2])]

        def flatten(r):
            return [
                n / 10 if n % 10 else n // 10
                for n in (d + off * 10 for d, off in zip(r, (x0, z0) * (len(r) // 2)))
            ]

        def shape(f):
            p = shp.Polygon(coords(f["p"]), [coords(h) for h in f.get("H", [])])
            return p if p.is_valid else p.buffer(0)

        if t["land"]:
            tile = shp.box(x0, z0, x0 + 512, z0 + 512)
            if t["land"] == 1:
                land.append(tile)
            else:
                for f in t["land"]:
                    p = shape(f).intersection(tile)
                    if p.area:
                        land.append(p)
        for x, z in coords(t.get("lamp", [])):
            lamps.add((round(x, 1), round(z, 1)))
        # Keep the tallest mapped tree of each 24 m square. Drop typical, procedural plantings.
        trees_here = t.get("t", [])
        for n in range(0, t.get("t0", len(trees_here)), 5):
            x = round(x0 + trees_here[n] / 10)
            z = round(z0 + trees_here[n + 1] / 10)
            h = round(trees_here[n + 2] / 10)
            if h < 3:
                continue
            cell = (x // 24, z // 24)
            if cell not in trees or h > trees[cell][2]:
                trees[cell] = (x, z, h)
        for b in t.get("b", []):
            if b["id"] in CUSTOM:
                found.add(b["id"])
                continue
            if b.get("pr"):
                continue
            ring = clean_ring(flatten(b["p"]))
            xs = ring[::2]
            zs = ring[1::2]
            lo = min(xs)
            hi = max(xs)
            top = min(zs)
            bot = max(zs)
            x = (lo + hi) / 2
            z = (top + bot) / 2
            idx = len(sky)
            h = max(1, round(b["h"], 1))
            sky.append(
                [
                    round(x),
                    round(z),
                    max(1, round(hi - lo)),
                    max(1, round(bot - top)),
                    h,
                ]
            )
            facade = b.get("f", "misc")
            name = b.get("n", "") or (
                "Blk " + str(b["no"]) if "no" in b and facade.startswith("hdb-") else ""
            )
            bucket(round(x), round(z))["b"].append([h, facade, name, ring, idx])
        for r in t.get("r", []):
            if r.get("tn") or r["k"] in SKIP_ROADS:
                continue
            q = flatten(r["p"])
            key = (r["id"], q[0], q[1], q[-2], q[-1])
            if key in seen:
                continue
            seen.add(key)
            bucket(x0, z0)["r"].append([r["w"], r.get("n", ""), q])
            countR += 1
        for f in t.get("a", []):
            kind = f["k"]
            if kind not in GREEN and kind not in WATER:
                continue
            p = shape(f)
            if p.area < 55:
                continue
            target = water if kind in WATER else green
            if p.area > (400 if kind in WATER else 3600):
                target.append(p.simplify(1.5))
            bucket(x0, z0)["a"].append(
                ["water" if kind in WATER else "green", clean_ring(flatten(f["p"]))]
            )
    # Keep trees at least 12 m apart even across tile and sampling-grid seams.
    selected = {}
    for (u, v), (x, z, h) in sorted(trees.items(), key=lambda e: -e[1][2]):
        nearby = (
            selected.get((i, j)) for i in (u - 1, u, u + 1) for j in (v - 1, v, v + 1)
        )
        if any(q and (x - q[0]) ** 2 + (z - q[1]) ** 2 < 144 for q in nearby):
            continue
        selected[(u, v)] = (x, z, h)
    for x, z, h in sorted(selected.values()):
        bucket(x, z)["t"].append([x, z, h])
    for x, z in sorted(lamps):
        bucket(x, z)["l"].append([x, z])
    print(len(lamps), "lamps;", len(selected), "trees", flush=True)
    print(
        len(sky),
        "buildings;",
        countR,
        "road paths;",
        len(chunks),
        "chunks; custom exclusions absent:",
        CUSTOM - found,
        flush=True,
    )
    write("sky", {"sky": sky})
    for key, chunk in chunks.items():
        write(key, chunk)
    print("Chunks complete, combining overview", flush=True)

    def union(parts, area):
        merged = shp.union_all(parts, grid_size=0.1)
        geoms = [
            p
            for p in shp.get_parts(merged)
            if p.geom_type == "Polygon" and p.area > area
        ]
        return sorted(geoms, key=lambda g: -g.area)

    def outline(p, eps):
        g = orient(p.simplify(eps), sign=-1)
        return clean_ring([round(u) for pt in g.exterior.coords[:-1] for u in pt])

    coast = union(land, 800)
    # The LTA drains divide Edgedale Plains into two dry pieces. The two
    # causeways, meanwhile, connect Coney Island to the main coast polygon.
    # Cut across each narrow causeway. Preserve the existing save ID for
    # Coney and leave both parts of the estate as unnumbered scenery.
    pieces = [coast[0]]
    for line in [[(6530, -14600), (6530, -14400)], [(8030, -12790), (8420, -12790)]]:
        pieces = [
            part
            for shape in pieces
            for part in split(shape, shp.LineString(line)).geoms
        ]
    main = max(pieces, key=lambda g: g.area)
    coney = next(p for p in pieces if p.contains(shp.Point(7410, -13900)))
    assert 850_000 < coney.area < 1_150_000 and coney is not main
    coast[0] = main
    coast.append(coast[17])
    coast[17] = coney
    coast.extend(p for p in pieces if p is not main and p is not coney and p.area > 800)
    # A hole in one piece of land can contain another, e.g. a canal
    # enclosing flats. Keep dry ground out of the inland water layer.
    index = shp.STRtree(coast)
    for p in coast:
        for h in p.interiors:
            hole = shp.Polygon(h)
            if hole.area > 1000:
                for i in index.query(hole):
                    if coast[i] is not p:
                        hole = hole.difference(coast[i])
                if not hole.is_empty:
                    water.append(hole)

    def flat_outlines(polys, eps):
        # The game draws simple rings. Divide a holed shape through its
        # interior and keep both halves instead of painting over the hole.
        for p in polys:
            clean = shp.set_precision(p.simplify(eps), 1)
            queue = list(shp.get_parts(clean))
            while queue:
                g = queue.pop()
                if g.geom_type != "Polygon" or g.area < 2:
                    continue
                holes = [
                    shp.Polygon(h) for h in g.interiors if shp.Polygon(h).area > 16
                ]
                if not holes:
                    yield [
                        round(x)
                        for pt in orient(g, sign=-1).exterior.coords[:-1]
                        for x in pt
                    ]
                    continue
                biggest = max(holes, key=lambda a: a.area)
                point = biggest.representative_point()
                left, top, right, base = g.bounds
                cutter = shp.LineString([(left - 2, point.y), (right + 2, point.y)])
                parts = [part for part in split(g, cutter).geoms if part.area > 0]
                assert len(parts) >= 2
                queue.extend(parts)

    print("coast", len(coast), flush=True)
    blue = union(water, 2900)
    parks = union(green, 10000)
    overview = {
        "chunks": sorted(chunks),
        "land": [outline(g, 3) for g in coast],
        "islands": [ISLANDS.get(n, "") for n in range(len(coast))],
        "green": list(flat_outlines(parks, 16)),
        "water": list(flat_outlines(blue, 1.5)),
    }
    write("overview", overview)
    print(
        len(overview["green"]),
        "park outlines,",
        len(overview["water"]),
        "water outlines;",
        sum(x.stat().st_size for x in out.glob("*.bin")),
        "bytes",
    )


if __name__ == "__main__":
    main()
