"""Shared 2D placement for arrivals and street-level clearances.

The kinematic solver in src/motion.ts uses the segment ending at a bend.
A centred tangent at a stop on that vertex can give a different kerb.
"""

from bisect import bisect_left
from itertools import accumulate
from math import dist, hypot
from typing import NamedTuple
import shapely as sh
import numpy as np


class Halt(NamedTuple):
    code: str
    dx: float
    dz: float
    x: float
    z: float

    def point(self, along=0.0, out=0.0):
        """Positive along is forward. Positive out is towards the left kerb."""
        return (
            self.x + along * self.dx + out * self.dz,
            self.z + along * self.dz - out * self.dx,
        )

    def rect(self, behind, forward, inner, outer):
        return sh.Polygon(
            [
                self.point(behind, inner),
                self.point(forward, inner),
                self.point(forward, outer),
                self.point(behind, outer),
            ]
        )


def platforms(data):
    seen = set()
    for road, width, one, line, records in data["roads"]:
        if not records:
            continue
        coords = list(zip(line[::2], line[1::2]))
        distance = list(
            accumulate((dist(p, q) for p, q in zip(coords, coords[1:])), initial=0.0)
        )
        for at, code, _, _ in records:
            idx = min(len(coords) - 1, bisect_left(distance, at, 1))
            x, z = coords[idx - 1]
            u, v = coords[idx]
            length = hypot(u - x, v - z)
            assert length > 0 and code not in seen
            seen.add(code)
            dx = (u - x) / length
            dz = (v - z) / length
            along = min(length, max(0, at - distance[idx - 1]))
            side = data["bays"][code]
            yield Halt(
                code, dx, dz, x + dx * along - dz * side, z + dz * along + dx * side
            )
    assert seen == set(data["calls"])


# Four hand-fitted platforms from src/layby.ts share a foundation
# with custom paving and foliage. All other locations use the LTA point.
fixed = {
    "10141": (-2628.7, -92.9),
    "10149": (-2560.725, -112.453),
    "03509": (449.6, 204.6),
    "03501": (513.1, 0),
}


def platform_gap(halt, pole):
    x, z = fixed.get(halt.code, pole[:2])
    gap = (x - halt.x) * halt.dz - (z - halt.z) * halt.dx
    return gap if halt.code in fixed else max(3.31, min(gap, 4.8))


# At these sites the marked road or an approach runs under a station,
# a construction boundary, or along a covered five-foot way. Numbers
# identify buildings in the source snapshot. Retain the upper footprint.
forecourts = {
    "25429": [1710],
    "46521": [27566],
    "44771": [25459],
    "58541": [53684],
    "10018": [64848],
    "53231": [69344],
    "63031": [97050],
    "96301": [125702],
    "19031": [30323],
    "13019": [49169],
    "58549": [53671],
    "81111": [102550],
    "92079": [113486],
    "03421": [77667],
    "27199": [5689],
    "27381": [7980],
    "27389": [7980],
    "13101": [67358, 67359, 67362, 67365, 67367],
    "07241": [76279, 76417, 76392, 76393, 76416],
    "02051": [77652],
    "05431": [65113],
    # Shophouse fronts beside Kreta Ayer Road. Retain each upper
    # storey above one continuous five-foot way along the terrace.
    "05241": [64784, 64786, 64788, 64789, 64790, 67634, 67661, 67678],
}


def forecourt_masks(data):
    openings = {}
    for halt in platforms(data):
        for i in forecourts.get(halt.code, ()):
            # Leave a boarding area and space for two vehicle lengths,
            # tapering back into the approach lane beyond the doors.
            if halt.code == "05241":
                # A level arcade with a 1.5 to 1.9 m recess.
                mask = halt.rect(-19, 26, 2.54, 5.49)
            elif halt.code in {"03421", "27199"}:
                # The cruise terminal drop-off and the station works
                # footprint over Nanyang Avenue span the covered lane.
                mask = halt.rect(-21, 22, -2.45, 7.13)
            else:
                mask = sh.Polygon(
                    [
                        halt.point(a, b)
                        for a, b in [
                            (-20, -2.4),
                            (20, -2.4),
                            (20, 1.93),
                            (11, 2.04),
                            (8.5, 6.54),
                            (-8.5, 6.54),
                            (-11, 2.04),
                            (-20, 1.93),
                        ]
                    ]
                )
            openings[i] = mask if i not in openings else openings[i] | mask
    return openings


# In the 3D game a low canopy or link above a bay must accommodate the
# high-deck roof pod. This is a visual approximation, not a height survey.
clear_height = 4.72


def bay_masks(data, shapes):
    stops = list(platforms(data))
    masks = [p.rect(-9.4, 9.4, -1.73, 1.73) for p in stops]
    idx = sh.STRtree(masks)
    out = {}
    for i, j in sorted(zip(*idx.query(shapes, predicate="intersects"))):
        out.setdefault(int(i), []).append(masks[j])
    return {i: sh.union_all(v) for i, v in out.items()}


def pier_polygons(origin, parts):
    # Both the durian and the camera fit below the MRT decks. The map
    # stores support coordinates in centimetres from the plan centre.
    x, z = origin[:2]
    for a in parts:
        if len(a) == 3:
            u, v, size = a
            left, top = x + u / 100, z + v / 100
            yield sh.box(left, top, left + size / 100, top + size / 100)
        else:
            yield sh.Polygon(
                np.cumsum(np.array(a).reshape(-1, 2), axis=0) / 100 + (x, z)
            )
