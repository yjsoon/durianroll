"""Derive clustered tree crowns and offshore building membership from the game tiles.

Run python public/map/build_canopy.py with Shapely 2 and NumPy. The projection,
coast and sources are the same as build_map.py. Arrays are in x/z metres.
"""

from pathlib import Path
import gzip
import json
import numpy as np
import shapely as sh

root = Path(__file__).parent


def read(key):
    return json.loads(gzip.decompress((root / (key + ".bin")).read_bytes()))


def area(coords):
    return sh.make_valid(sh.Polygon(np.reshape(coords, (-1, 2))))


overview = read("overview")
sky = read("sky")["sky"]
land = [area(p) for p in overview["land"]]
green = [area(p) for p in overview["green"] if len(p) > 5]
water = [area(p) for p in overview["water"] if len(p) > 5]
land_index = sh.STRtree(land)
green_index = sh.STRtree(green)
water_index = sh.STRtree(water + [])
named = {i for i, name in enumerate(overview["islands"]) if name}
source = np.asarray(
    [tree for key in sorted(overview["chunks"]) for tree in read(key)["t"]],
    dtype=np.int32,
)
buildings = np.asarray(sky)


def on_island(x, z):
    index = np.full(len(x), -1, dtype=np.int32)
    i, j = land_index.query(sh.points(x, z), predicate="intersects")
    index[i] = j
    return index


membership = on_island(buildings[:, 0], buildings[:, 1])
offshore = {
    i: np.flatnonzero(membership == i).tolist() for i in sorted(named) if i != 0
}


def group(span, sample):
    # Keep each clump anchored at an actual mapped tree. Use density and
    # mature tree heights to determine how much canopy fills the cell.
    cells = (source[:, 0] // span) * 8192 + source[:, 1] // span
    bins, reverse, n = np.unique(cells, return_inverse=True, return_counts=True)
    order = np.lexsort((source[:, 2], cells))
    dense = order[np.cumsum(n) - 1]
    x, z, height = source[dense].T
    greenery = np.zeros(len(n), dtype=bool)
    points = sh.points(x, z)
    greenery[green_index.query(points, predicate="intersects")[0]] = True
    trees = np.column_stack((x, z, np.minimum(height, 36), n, greenery))
    if sample:
        # Green polygons include nature reserves which have no individual
        # street tree records. Add clumps within them, away from reservoirs.
        xx, zz = np.mgrid[-28000:27000:span, -21500:15000:span]
        positions = np.column_stack((xx.flatten(), zz.flatten()))
        rng = np.random.default_rng(12531)
        positions += rng.integers(-span // 4, span // 4, positions.shape)
        points = sh.points(positions)
        mask = np.zeros(len(points), dtype=bool)
        mask[green_index.query(points, predicate="within")[0]] = True
        mask[water_index.query(points, predicate="intersects")[0]] = False
        x, z = positions.T
        mask[np.isin((x // span) * 8192 + z // span, bins)] = False
        extra = np.column_stack(
            (
                positions[mask],
                rng.integers(17, 26, mask.sum()),
                np.full(mask.sum(), 26),
                np.ones(mask.sum(), dtype=int),
            )
        )
        trees = np.vstack((trees, extra))
    x, z, height, count, greenery = trees.T
    coast = on_island(x, z)
    width = np.minimum(span * 1.08, 9 + 18 * np.sqrt(count) + 56 * greenery)
    width = np.where(greenery > 0, width, np.minimum(width, span * 0.68))
    valid = (coast >= 0) & ((count >= 3) | (greenery > 0) | (height > 20))
    return (
        np.column_stack((x, z, width, height, greenery, coast))[valid]
        .astype(int)
        .tolist()
    )


canopy = group(151, True)
# A denser layer for mid-rise views. Stored in spatial order for cheap gzip.
local = group(64, False)
print("Tree samples", len(source), "local", len(local), "distant", len(canopy))
print("Offshore structures", sum(map(len, offshore.values())))
payload = json.dumps(
    {"coast": offshore, "canopy": canopy, "street": local}, separators=(",", ":")
)
(root / "canopy.bin").write_bytes(gzip.compress(payload.encode(), mtime=0))
