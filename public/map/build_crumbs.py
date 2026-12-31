"""Place pavement finds in clear runs between the larger street props.

See CRUMBS.txt for data licences and exact inputs. Coordinates throughout
are those of the assembled game. All the geometric work happens here.
"""

import argparse
import gzip
import json
import subprocess
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

from build_grounds import (
    clean,
    corridor,
    layer,
    pairs,
    project,
    raw,
    read,
    rect,
    root,
    survey,
)
from stop_geometry import platforms, platform_gap

start = time.monotonic()


def note(*args):
    print("%4ds" % (time.monotonic() - start), *args, flush=True)


def project_rings(file):
    for kind, coords, props in raw(file):
        if kind not in ("Polygon", "MultiPolygon"):
            continue
        for rings in [coords] if kind == "Polygon" else coords:
            yield clean(
                sh.Polygon(project(rings[0]), [project(q) for q in rings[1:]])
            ), props


def park_paths():
    # Use only the extra NParks paths actually drawn in this version.
    for section in sorted((root / "habitats").glob("*.bin")):
        data = read("habitats/" + section.stem)
        for key, tile in sorted(data.items()):
            offset = np.array(key.split("_"), float) * 2048
            for _, *coords in tile["p"]:
                yield sh.LineString(pairs(coords) / 10 + offset)


def sample(lines, spacing, height, theme, lateral=None):
    # Work on distances along paths, treating curves as single paths.
    # Use a chord centred at the sample for the direction of a group.
    paths = np.asarray(lines)
    length = sh.length(paths)
    n = np.maximum(1, np.rint(length / spacing).astype(int))
    n[length < 3.3] = 0
    repeated = np.repeat(paths, n)
    total = np.cumsum(n)
    i = np.arange(total[-1]) - np.repeat(total - n, n)
    at = (i + 0.5) * np.repeat(length / n.clip(min=1), n)

    def xy(d):
        return sh.get_coordinates(sh.line_interpolate_point(repeated, d))

    mid = xy(at)
    dx, dz = (xy(at + 0.7) - xy(at - 0.7)).T
    if lateral is not None:
        offset = np.repeat(lateral, n) / np.maximum(0.1, np.hypot(dx, dz))
        mid += np.column_stack([-dz * offset, dx * offset])
    angle = np.rint(16 * np.arctan2(dz, dx) / np.pi) % 16
    return np.column_stack(
        (np.rint(mid * 8), angle, np.full(len(mid), height), np.full(len(mid), theme))
    ).astype(np.int32)


def paths(net):
    ground = defaultdict(list)
    for key in layer("grounds"):
        offset = np.array(key.split("_"), float) * 2048
        for k, _, *r in read("grounds/" + key).get("w", []):
            if k != 4:
                ground[k].append(sh.LineString(pairs(r) / 10 + offset))
    sidewalks = [
        sh.LineString(pairs(p))
        for k in sorted(survey)
        for p in read("streets/" + k)["foot"]
        if len(p) >= 4
    ]
    trails = list(park_paths())
    # Back streets often have a shoulder but no surveyed walking line.
    # Sample both sides. The regular geometry filters keep only clear
    # service strips outside both representations of the running lanes.
    roads = [
        (sh.LineString(pairs(p)), w * 0.5 + 0.89)
        for name, w, _, p, *_ in net["roads"]
        if name and w <= 9.5
    ]
    lines, widths = zip(*roads)
    offsets = np.array(widths)
    shoulder = sample(lines, 9.1, 5, 0, offsets)
    opposite = sample(lines, 9.1, 5, 0, -offsets)
    if len(trails) < 100:
        raise ValueError("Build habitats before crumbs")

    # Higher priority paths first where two surveys describe the same strip.
    parts = [
        sample(ground[3], 4.0, 4, 6),
        sample(sidewalks, 5.5, 0, 0),
        sample(trails, 8.8, 6, 4),
        sample(ground[2], 6.1, 3, 3),
        sample(ground[5], 7, 5, 3),
        sample(ground[0], 10.5, 1, 0),
        sample(ground[1], 14, 2, 4),
        shoulder,
        opposite,
    ]
    note("Samples by path type", *(len(part) for part in parts))
    out = np.vstack(parts)
    return out, sidewalks, trails, sum(len(p) for p in parts[:-2])


# Three clearance radii. The widest groups can include an off-centre
# parcel. Intersections and narrow paths can still take one tiny find.
room = (0.21, 0.56, 0.98)


class Layout:
    def __init__(self, sites):
        self.sites = sites
        self.xy = sites[:, :2] / 8
        self.index = sh.STRtree(sh.points(self.xy))
        self.clear = np.full(len(sites), 3, np.uint8)

    def avoid(self, shapes, extra=0):
        if not len(shapes):
            return
        for n, gap in enumerate(room):
            hits = self.index.query(shapes, predicate="dwithin", distance=extra + gap)[
                1
            ]
            # An earlier layer may already have reserved the location.
            np.minimum.at(self.clear, hits, n)

    def dry(self, overview):
        land = np.zeros(len(self.xy), bool)
        for r in overview["land"]:
            g = clean(sh.Polygon(pairs(r)))
            sh.prepare(g)
            land[self.index.query(g, predicate="covers")] = True
            self.avoid([g.boundary])
        self.clear[~land] = 0
        self.avoid([clean(sh.Polygon(pairs(r))) for r in overview["water"]], 0.23)

    def asphalt(self, data):
        for key in sorted(data["chunks"]):
            tile = read(key)
            self.avoid(
                [clean(sh.Polygon(pairs(r))) for _, _, _, r, _ in tile["b"]], 0.14
            )
            if tile["r"]:
                lines = [
                    sh.LineString(pairs(p)) for _, _, p in tile["r"] if len(p) >= 4
                ]
                widths = np.array([w * 0.5 for w, _, p in tile["r"] if len(p) >= 4])
                self.avoid(lines, widths + 0.11)
            for items in (tile["l"], tile.get("sign", []), tile.get("t", [])):
                if items:
                    self.avoid(sh.points([[x, z] for x, z, *_ in items]), 0.39)
        for key in sorted(survey):
            detail = read("streets/" + key)
            self.avoid(
                [
                    clean(sh.Polygon(pairs(p), [pairs(h) for h in holes]))
                    for p, *holes in detail["rd"]
                ],
                0.11,
            )
            self.avoid(
                [sh.LineString(pairs(p)) for p in detail["rail"] if len(p) >= 4], 0.12
            )
            self.avoid([sh.Polygon(pairs(p)) for p in detail["shelter"] if len(p) >= 6])
            self.avoid(
                [sh.LineString(pairs(p)) for p in detail["kerb"] if len(p) >= 4], 0.088
            )
            if links := [sh.Polygon(pairs(p)) for p in detail["link"] if len(p) >= 6]:
                covering = self.index.query(links, predicate="intersects")[1]
                self.sites[covering, 3] = 7
            if key in layer("footways"):
                offset = np.array(key.split("_"), float) * 2048
                walks = [
                    sh.Polygon(
                        pairs(p) / 10 + offset, [pairs(h) / 10 + offset for h in holes]
                    )
                    for _, p, *holes in read("footways/" + key)
                ]
                on = self.index.query(walks, predicate="intersects")[1]
                self.sites[on[self.sites[on, 3] == 1], 3] = 3
            if detail["bollard"]:
                self.avoid(sh.points([[x, z] for x, z, *_ in detail["bollard"]]), 0.16)
        for link in layer("ecolinks")["links"]:
            self.avoid([sh.LineString(pairs(link["path"]))], 1.7 * link["lanes"] + 0.25)
        e = read("expressways")
        for r in (
            e["routes"]
            + e["elevated"]
            + [{"line": a[6], "spans": a[7]} for a in e["connectors"]]
        ):
            coords = pairs(r["line"]) / 10
            for i, (begin, grade, lanes, *_) in enumerate(r["spans"]):
                end = (
                    r["spans"][i + 1][0] + 1 if i + 1 < len(r["spans"]) else len(coords)
                )
                if end > begin + 1 and grade == 0:
                    self.avoid(
                        [sh.LineString(coords[begin:end])], max(2.7, 1.7 * lanes + 0.52)
                    )
        # Leave the existing short timed play routes alone.
        self.avoid(
            [
                sh.Point(x, z)
                for x, z in [(-3303.5, -256.5), (-1723.1, -5254.5), (-2829.4, 53.1)]
            ],
            19,
        )
        self.avoid(
            [corridor([x, z], h, -1, 8) for _, x, z, h, _ in layer("tea-ways")], 0.9
        )
        for key, bag in read("greenery").items():
            if bag:
                offset = np.array(key.split("_"), float) * 256
                self.avoid(
                    sh.points(np.array(bag).reshape(-1, 5)[:, :2] + offset), 0.48
                )

    def at(self, rows, margin):
        if rows:
            self.avoid(sh.points([r[:2] for r in rows]), margin)

    def fixtures(self, net):
        self.avoid(
            [sh.LineString(pairs(r)) for _, _, _, r, *_ in net["roads"]],
            np.array([w * 0.5 + 0.12 for _, w, *_ in net["roads"]]),
        )
        stops = {p[2]: p for p in net["stops"]}
        self.avoid(
            [
                h.rect(-6.4, 6.42, 1.17, platform_gap(h, stops[h.code]) + 1.6)
                for h in platforms(net)
            ]
        )
        self.avoid([sh.Point(x, z) for x, z, *_ in net["views"].values()], 0.94)
        self.avoid(
            [
                corridor([x, z], h, -2.45, 7.8)
                for _, _, x, z, h, *_ in layer("arrivals")
            ],
            1.2,
        )
        self.avoid(
            [rect([x, z], h, w + 0.58, 2.25) for _, x, z, h, w, *_ in read("shops")]
        )
        self.at([(r[8], r[9]) for r in read("housing")], 0.92)
        for polos in (layer("wayfinding")["lights"], read("junctions")["poles"]):
            self.at([p for rows in polos.values() for p in rows], 0.23)
        for corners in (read("corners"), read("junctions")["corners"]):
            entries = [r for rows in corners.values() for r in rows]
            self.at([r[1:3] for r in entries], 0.56)
            self.at([r[7:9] for r in entries if r[0] in (63, 64) and len(r) > 7], 0.8)
        for key in layer("grounds"):
            offset = np.array(key.split("_"), float) * 2048
            g = read("grounds/" + key)
            self.at([offset + np.array(r[:2]) / 10 for r in g.get("t", [])], 0.46)
            props = g.get("g", [])
            self.at([offset + np.array(r[:2]) / 10 for r in props], 0.62)
            self.at(
                [
                    offset + np.array(r[:2]) / 10
                    for r in props
                    if r[2] in (54, 55, 56, 57, 72, 74, 81, 84, 85, 86)
                ],
                2.6,
            )
            self.avoid(
                [
                    rect(offset + np.array([x, z]) / 10, h / 1000, l / 10, w / 10)
                    for x, z, h, l, w, _ in g.get("l", [])
                ]
            )
        fixed = json.loads(
            subprocess.check_output(["node", "--import", "tsx", "arrivals.ts"])
        )
        self.avoid([clean(sh.Polygon(pairs(p))) for p in fixed["fixed"]], 0.14)
        self.avoid(
            [sh.Point(x, z) for _, x, z, r in fixed["landmarks"] if r > 0],
            np.array([r + 0.14 for _, x, z, r in fixed["landmarks"] if r > 0]),
        )

        # Use the same model boundaries as the pedestrians for tower
        # bases and the malls where the ground storey extends further.
        model = json.loads(
            subprocess.check_output(["node", "--import", "tsx", "walk-bounds.ts"])
        )
        self.avoid([clean(sh.Polygon(p)) for p in model["polygons"]], 0.14)
        self.avoid([rect([x, z], h, l, w) for x, z, h, l, w in model["boxes"]], 0.14)
        self.at(model["discs"], np.array([r + 0.14 for x, z, r in model["discs"]]))

    def props(self, data):
        # curb slots 10 and 11 move along the edge of a road
        def batch(rows):
            a = np.array(rows)
            a = a[~np.isin(a[:, 2], [10, 11])]
            if len(a):
                self.avoid(
                    sh.points(a[:, 3:5]), np.minimum(a[:, 5] * 0.52, 1.55) + 0.05
                )

        count = 0
        rows = []
        with data.open() as f:
            for line in f:
                rows.extend(json.loads(line))
                if len(rows) > 8000:
                    count += len(rows)
                    batch(rows)
                    rows = []
            if rows:
                count += len(rows)
                batch(rows)
        assert count > 400000, "incomplete input from curbs.ts --check"

        script = """import { opening } from './src/stock.ts'
console.log(JSON.stringify(opening().filter(it=>!it.indoor && !it.motion).map(({x,z,s})=>[x,z,s])))"""
        stock = json.loads(
            subprocess.check_output(
                ["node", "--import", "tsx", "--input-type", "module", "-e", script]
            )
        )
        self.at(stock, np.array([min(0.52 * s, 1.8) + 0.05 for x, z, s in stock]))
        # The market exit, gates and two hand-built rows of stalls.
        self.avoid([rect([-2643 + 42 * 0.788, 74 - 42 * 0.615], 0.662, 119, 29)])

    def mark(self, coords, radius, theme):
        ids = self.index.query(
            sh.points([p[:2] for p in coords]), predicate="dwithin", distance=radius
        )[1]
        self.sites[ids, 4] = theme

    def themes(self, folder, net, upper, trails):
        # The busiest strip and kerb take precedence over a parallel, lower
        # pathway. Nearly coincident tracks should not float over one another.
        ids = self.index.query(trails, predicate="dwithin", distance=0.9)[1]
        self.sites[ids, 3] = 6
        ids = self.index.query(upper, predicate="dwithin", distance=0.96)[1]
        self.sites[ids, 3] = 0
        entrance = self.sites[:, 4] == 6
        self.mark([(r[6], r[7]) for r in read("housing")], 46, 3)
        self.mark(net["stops"], 39, 2)
        self.mark([(r[2] / 10, r[3] / 10) for r in layer("mrt")["gates"]], 62, 2)
        self.mark([(r[1], r[2]) for r in read("shops")], 26, 5)
        self.mark(net["centres"], 93, 1)
        for g, p in project_rings(folder / "nature_plan.geojson"):
            if p["CLASSIFCTN"].strip() == "NATURE RESERVE":
                self.clear[self.index.query(g, predicate="intersects")] = 0
        for g, p in project_rings(folder / "nparks_reserves.geojson"):
            if p["N_RESERVE"]:
                self.clear[self.index.query(g, predicate="intersects")] = 0
            else:
                self.sites[self.index.query(g, predicate="intersects"), 4] = 4
        for g, p in project_rings(folder / "mall_links.geojson"):
            if p["CLASSIFCTN"].strip() == "MALL":
                self.sites[
                    self.index.query(g, predicate="dwithin", distance=4.2), 4
                ] = 5

        # A second route can pass through the same approach. Keep even
        # these shoulders free of larger objects across the full doorway.
        approaches = []
        for home in read("housing"):
            if len(home) <= 11:
                continue
            x, z, ax, az, h, length = home[6:12]
            end = [x - np.sin(h) * (length + 2.4), z - np.cos(h) * (length + 2.4)]
            approaches.append(sh.LineString([[ax, az], end]))
        entrance[
            self.index.query(approaches, predicate="dwithin", distance=1.73)[1]
        ] = True
        self.sites[entrance, 4] = 6

    def retain(self, first_shoulder):
        # Suppress duplicate survey paths, including across tile boundaries.
        # Wider gaps in the secondary layer leave room for the mapped strip.
        ids = np.flatnonzero(self.clear)
        pts = self.xy[ids]
        # A wider radius for supplemental road shoulders keeps them out
        # of areas that already have paths and discourages regular rows.
        pairs = cKDTree(pts).query_pairs(3.36, output_type="ndarray")
        keep = np.ones(len(ids), bool)
        keep[pairs[:, 1]] = False
        shoulders = np.searchsorted(ids, first_shoulder)
        if shoulders < len(pts):
            gap = cKDTree(pts[:shoulders]).query(
                pts[shoulders:], distance_upper_bound=4.2
            )[0]
            keep[shoulders:] &= ~np.isfinite(gap)
        chosen = ids[keep]
        note("Secondary verges", int(np.sum(chosen >= first_shoulder)))
        return np.column_stack([self.sites[chosen], self.clear[chosen]])


def report(layout, label):
    note(label, np.bincount(layout.clear))


digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"


def encode(sites, check):
    # One region request covers sixteen of the existing street tiles, and
    # a 64 m cell holds a string with five printable characters per group.
    regions = defaultdict(dict)
    for tile in sorted(survey):
        i, j = map(int, tile.split("_"))
        regions[f"{(i+2)//4}_{(j+1)//4}"][tile] = defaultdict(list)
    count = 0
    for x, z, a, h, t, w in sites.tolist():
        i, j = x // 16384, z // 16384
        tile = f"{i}_{j}"
        if tile not in survey:
            continue
        n = (
            (z % 512) * 512
            + x % 512
            + (a << 18)
            + (h << 22)
            + (t << 25)
            + ((w - 1) << 28)
        )
        cell = (x // 512) % 32 + 32 * ((z // 512) % 32)
        key = f"{(i+2)//4}_{(j+1)//4}"
        regions[key][tile][cell].append(
            "".join(digits[(n >> j) & 63] for j in range(0, 30, 6))
        )
        count += 1

    out = root / "crumbs"
    if not check:
        out.mkdir(exist_ok=True)
    size = 0
    for region, tiles in sorted(regions.items()):
        value = {
            tile: {key: "".join(cells[key]) for key in sorted(cells)}
            for tile, cells in tiles.items()
        }
        raw = json.dumps(value, separators=(",", ":")).encode()
        packed = gzip.compress(raw, compresslevel=9, mtime=0)
        file = out / (region + ".bin")
        if check:
            if read("crumbs/" + region) != json.loads(raw):
                raise ValueError(f"{file} differs")
        else:
            file.write_bytes(packed)
        size += len(packed)
    note("regions", len(regions), "groups", count, "bytes", size)
    assert size < 4_200_000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("curbs", type=Path)
    ap.add_argument(
        "--check", action="store_true", help="Verify regional data without writing"
    )
    opts = ap.parse_args()
    net = read("life")
    pts, upper, trails, shoulders = paths(net)
    layout = Layout(pts)
    data = read("overview")
    layout.themes(opts.folder, net, upper, trails)
    del upper, trails
    report(layout, "themed")
    layout.dry(data)
    report(layout, "dry")
    layout.asphalt(data)
    report(layout, "streets")
    layout.fixtures(net)
    report(layout, "fixtures")
    layout.props(opts.curbs)
    report(layout, "props")
    sites = layout.retain(shoulders)
    for k, label in [(3, "surfaces"), (4, "themes"), (5, "groups")]:
        note(label, np.bincount(sites[:, k]))
    note("total", len(sites))
    encode(sites, opts.check)


if __name__ == "__main__":
    main()
