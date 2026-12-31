#!/usr/bin/env python3
"""Prepare beach and shoal meshes from the Fly Around SG island snapshot.

Usage: python public/map/build_beaches.py PATH_TO_FLY_AROUND_SG
Requires shapely >= 2.1 (GEOS >=3.10) and numpy. See BEACHES.txt.
"""

import argparse
import gzip
import json
import math
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).parent
BLOCKED = {
    "pier",
    "dock",
    "marina",
    "breakwater",
    "groyne",
    "bridge_deck",
    "pool",
    "rock",
    "mangrove",
}
SPAN = 1024


def read(name):
    return json.loads(gzip.decompress((HERE / (name + ".bin")).read_bytes()))


def polygon(coords):
    p = sh.Polygon(np.reshape(coords, (-1, 2)))
    return p if p.is_valid else p.buffer(0)


def source(root):
    # Remove the 24 m shared collar at tile boundaries before assembling
    # the original OSM areas. Skip natural=sand (includes land reclamation).
    areas, barriers = [], []
    for i, j, *_ in json.loads((root / "index.json").read_text())["tiles"]:
        tile = json.loads(gzip.decompress((root / "t" / f"{i}_{j}.gz").read_bytes()))
        x, z = i * 512, j * 512

        def points(r):
            return np.reshape(r, (-1, 2)) / 10 + (x, z)

        for f in tile.get("a", []):
            kind = f["k"]
            if kind != "beach" and kind not in BLOCKED:
                continue
            p = sh.Polygon(points(f["p"]), [points(h) for h in f.get("H", [])])
            if not p.is_valid:
                p = p.buffer(0)
            p = p.intersection(sh.box(x, z, x + 512, z + 512))
            if p.area > 0.1:
                (areas if kind == "beach" else barriers).append(p)
    return sh.union_all(areas, grid_size=0.1).buffer(0), barriers


def exclusions(barriers, coast, overview):
    port = read("harbour")
    barriers.extend(polygon(p) for p in port["yards"])
    for x, z, h, length, *_ in port["quays"]:
        h *= math.pi / 1800
        end = (x + length * math.sin(h)) / 10, (z - length * math.cos(h)) / 10
        barriers.append(sh.LineString([(x / 10, z / 10), end]).buffer(56))
    near = coast.buffer(22)
    sh.prepare(near)
    avoid = [p for p in barriers if near.intersects(p)]
    for key in overview["chunks"]:
        u, v = [int(i) * 2048 for i in key.split("_")]
        if not near.intersects(sh.box(u - 512, v - 512, u + 2560, v + 2560)):
            continue
        tile = read(key)
        for _, _, _, p, *_ in tile["b"]:
            shape = polygon(p)
            if near.intersects(shape):
                avoid.append(shape)
        for width, _, pts in tile["r"]:
            axis = sh.LineString(np.reshape(pts, (-1, 2)))
            if near.intersects(axis):
                avoid.append(axis.buffer(width / 2 + 1.18, quad_segs=2))
    return sh.union_all(avoid).buffer(0.64, quad_segs=2)


def pieces(g, area=0.01):
    return (p for p in sh.get_parts(g) if p.geom_type == "Polygon" and p.area >= area)


def triangulate(shape, coast, wet):
    # Constrain the zero line and the inner swash band. A long
    # shoal must not form a straight chord across an inlet or island.
    pts = sh.segmentize(shape.simplify(0.003), 9)
    tris = sh.get_parts(sh.constrained_delaunay_triangles(pts))
    if not len(tris):
        return
    corners = sh.get_coordinates(tris).reshape((-1, 4, 2))[:, :3]
    coords = np.rint(corners * 100).astype(int)
    a = coords[:, 1] - coords[:, 0]
    b = coords[:, 2] - coords[:, 0]
    area = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    coords[area > 0] = coords[area > 0, ::-1]
    coords = coords[np.abs(area) > 5].reshape(-1, 2)
    if not len(coords):
        return
    # Insert a sample inside a thin triangular spit bounded on
    # three sides by water, or the matching pocket of shallow sea.
    flat = (
        (sh.distance(sh.points(coords / 100), coast) < 0.01).reshape(-1, 3).all(axis=1)
    )
    flat &= np.abs(area[np.abs(area) > 5]) > 2000
    if flat.any():
        faces = coords.reshape(-1, 3, 2)
        triangles = faces[flat]
        mid = np.rint(triangles.mean(axis=1)).astype(int)
        split = [
            np.stack([triangles[:, i - 1], triangles[:, i], mid], axis=1)
            for i in range(3)
        ]
        coords = np.concatenate([faces[~flat], *split]).reshape(-1, 2)
    # Quantise to signed centimetres, with a distinct wet edge.
    points, indices = np.unique(coords, axis=0, return_inverse=True)
    depth = sh.distance(sh.points(points / 100), coast)
    dist = np.rint(np.minimum(depth, 9 if not wet else 15) * 100).astype(int)
    if wet:
        dist = -np.maximum(1, dist)
    return np.column_stack([points, dist]), indices.ravel().reshape(-1, 3)


def generate(source_dir):
    overview = read("overview")
    islands = sh.union_all([polygon(p) for p in overview["land"]])
    water = sh.union_all([polygon(p) for p in overview["water"]])
    beaches, barriers = source(source_dir / "public" / "island")
    blocked = exclusions(barriers, beaches, overview)
    # Anchor to the actual shoreline used by the controller, which
    # can be up to 3 m either side of the detailed survey outline.
    beach = beaches.simplify(0.36)
    edge = islands.boundary.intersection(beach.buffer(3.2)).difference(blocked)
    dry = (
        beach.union(edge.buffer(3.4)).difference(blocked).intersection(islands)
    ).difference(water)
    dry = sh.union_all([p for p in pieces(dry, 7) if p.distance(edge) < 3.5])
    shoal = (
        edge.buffer(14, quad_segs=3)
        .difference(islands)
        .difference(blocked)
        .difference(water)
    )
    cells = {}
    for wet, shape in enumerate((dry, shoal)):
        for patch in pieces(shape, 2):
            l, t, r, b = patch.bounds
            for i in range(math.floor(l / SPAN), math.floor(r / SPAN) + 1):
                for j in range(math.floor(t / SPAN), math.floor(b / SPAN) + 1):
                    x, z = i * SPAN, j * SPAN
                    tile = sh.box(x, z, x + SPAN, z + SPAN)
                    p = patch.intersection(tile)
                    if p.area > 0.01:
                        cells.setdefault((x, z), [[], []])[wet].append(p)
    result = []
    for (x, z), sides in sorted(cells.items()):
        region = sh.box(x - 18, z - 18, x + SPAN + 18, z + SPAN + 18)
        coast = edge.intersection(region)
        if coast.is_empty:
            continue
        band = coast.buffer(3.75, quad_segs=2)
        verts, faces = [], []
        for wet, patches in enumerate(sides):
            area = sh.union_all(patches)
            for surface in [area.intersection(band), area.difference(band)]:
                for patch in pieces(surface):
                    part = triangulate(patch, coast, wet)
                    if part is None:
                        continue
                    points, indices = part
                    faces.extend((indices + len(verts) // 3).ravel().tolist())
                    verts.extend((points - [x * 100, z * 100, 0]).ravel().tolist())
        if faces:
            result.append([x, z, verts, faces])
    vertices = sum(len(r[2]) // 3 for r in result)
    triangles = sum(len(r[3]) // 3 for r in result)
    print(
        f"{dry.area:.0f} m² sand, {edge.length:.0f} m coast, {shoal.area:.0f} m² shallows"
    )
    print(f"{len(result)} cells, {vertices} vertices, {triangles} triangles")
    return result


def coverage(data):
    # A tiny row index for deciding whether to fetch beaches.bin. Include
    # 160 m of approach so a moving durian can stream ahead of the coast.
    cell, pad = 12800, 16000  # centimetres
    rows = {}
    for x, z, vertices, faces in data:
        for i in range(0, len(faces), 3):
            tri = faces[i : i + 3]
            xs = [x * 100 + vertices[j * 3] for j in tri]
            zs = [z * 100 + vertices[j * 3 + 1] for j in tri]
            left, right = (min(xs) - pad) // cell, (max(xs) + pad) // cell
            for j in range((min(zs) - pad) // cell, (max(zs) + pad) // cell + 1):
                rows.setdefault(j, set()).add((left, right))
    for j, spans in rows.items():
        limits = []
        for left, right in sorted(spans):
            if limits and left <= limits[-1] + 1:
                limits[-1] = max(limits[-1], right)
            else:
                limits.extend([left, right])
        rows[j] = limits
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    data = generate(parser.parse_args().source)
    index = HERE.parent.parent / "src" / "beach-cells.json"
    index.write_text(
        json.dumps(coverage(data), separators=(",", ":"), sort_keys=True) + "\n"
    )
    raw = json.dumps(data, separators=(",", ":")).encode()
    (HERE / "beaches.bin").write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
