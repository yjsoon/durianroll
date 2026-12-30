"""Fit the LTA pole export to simulated bus approaches.

python -B public/map/build_platforms.py /path/to/ltastops.geojson [--check]
Run after bays and passages. Python 3.10+, Shapely 2.1+.
See TRANSPORT.txt for the source, assumptions and licence.
"""

import gzip
import json
import re
import sys
from collections import Counter
from math import hypot
from pathlib import Path

import shapely as sh
from stop_geometry import platforms, platform_gap, fixed, pier_polygons

root = Path(__file__).parent
project = root.parent.parent


def read(name):
    return json.loads(gzip.decompress((root / (name + ".bin")).read_bytes()))


def matches(dataset, data):
    stops = {r[2]: r[:2] for r in data["stops"]}
    status = Counter()
    result = {}
    for point in dataset["features"]:
        p = point["properties"]
        code = p["BUS_STOP_NUM"]
        if code not in data["calls"]:
            continue
        x, z = stops[code]
        lng, lat = point["geometry"]["coordinates"][:2]
        # The two public exports are from different snapshots. A five-digit
        # code alone can accidentally match a stop that moved down the road.
        if hypot((lng - 103.856) * 111291.6 - x, (1.285 - lat) * 110574.6 - z) > 4:
            status["changed"] += 1
            continue
        assert code not in result
        label = (p.get("BUS_ROOF_NUM") or "").strip().upper()
        if re.fullmatch(r"B\d{1,3}[A-Z]?", label):
            result[code] = label
            status["signed"] += 1
        elif label.startswith("NIL"):
            result[code] = "-"
            status["pole"] += 1
        else:
            # 0 and unknown are not proof that the stop has no roof.
            status["unlabelled"] += 1
    print("October 2026 LTA bus stop match", status, flush=True)
    return result


def fit(dataset, data):
    groups = matches(dataset, data)
    poles = {r[2]: r for r in data["stops"]}
    sky = read("sky")["sky"]
    plans = read("passages") + json.loads(
        (project / "src/cbd-arcades.json").read_text()
    )
    clearances = {i: cm for i, cm, *_ in plans}
    openings = {a[0]: a[4] for a in plans}
    masks, ids, above, roof_ids = [], [], [], []
    for key in sorted(read("overview")["chunks"]):
        for height, style, name, xy, i in read(key)["b"]:
            wall = sh.Polygon(zip(xy[::2], xy[1::2]))
            if i in openings:
                parts = list(pier_polygons(sky[i], openings[i]))
                if clearances[i] < 450:
                    above.append(wall)
                    roof_ids.append(i)
            else:
                parts = [wall]
            masks.extend(parts)
            ids.extend([i] * len(parts))
    solid = sh.STRtree(masks)
    low = sh.STRtree(above)
    rank = Counter()
    collisions = []
    pads = {}
    for halt in platforms(data):
        code = halt.code
        gap = platform_gap(halt, poles[code])
        # The high-deck body has 2.54 m between flanks. Mirrors may project
        # further on the nearside. Check the occupied box against both the
        # lower plan and overhead slabs at every stop.
        hull = halt.rect(-5.94, 5.965, -1.273, 1.273)
        for idx, keys in [(solid, ids), (low, roof_ids)]:
            for j in idx.query(hull, predicate="intersects"):
                area = (idx.geometries[j] & hull).area
                if area > 0.001:
                    collisions.append((code, keys[j], round(area, 4)))
        label = groups.get(code, "")
        # Four variants are shared by all stops. Use the full length only
        # where a rear screen and front boarding path both fit.
        length = 0
        if label != "-":
            if code in fixed:
                length = 9
            else:
                for size in [12, 9, 6]:
                    test = halt.rect(
                        -size * 0.5 - 0.1, size * 0.5 + 0.1, gap - 1.25, gap + 1.35
                    )
                    if len(solid.query(test, predicate="intersects")):
                        continue
                    if len(low.query(test, predicate="intersects")):
                        continue
                    length = size
                    break
        offset = 0
        if length == 0:
            # +x is the front of the bus. Keep the marker clear of both
            # doors. Try the kerb first where the verge is very narrow.
            for x in [
                3,
                1.6,
                -1.8,
                -3.6,
                0,
                3.4,
                -5.53,
                -6.6,
                6.8,
                8.0,
                -8.0,
                9.0,
                -9.0,
            ]:
                for delta in [
                    0,
                    -0.42,
                    -0.82,
                    -1.03,
                    round(2.18 - gap, 2),
                    round(1.895 - gap, 2),
                    0.52,
                    1.05,
                ]:
                    if gap + delta < 1.88:
                        continue
                    rect = halt.rect(
                        x - 0.102, x + 0.102, gap + delta - 0.425, gap + delta + 0.425
                    )
                    if not len(solid.query(rect, predicate="intersects")):
                        offset = (x, delta)
                        break
                if offset:
                    break
            if not offset:
                raise ValueError("No room for platform marker at " + code)
        rank[length] += 1
        if label == "-":
            label = ""
        row = [length, label]
        if offset:
            row.extend(offset)
        pads[code] = row
    print("Shelter modules", rank, "checked", len(pads), "bays", flush=True)
    print("Stationary body or roof issues", len(collisions), collisions[:25])
    assert not collisions
    assert len(pads) == len(data["calls"])
    return dict(sorted(pads.items()))


if __name__ == "__main__":
    source = json.loads(Path(sys.argv[1]).read_bytes())
    data = read("life")
    pads = fit(source, data)
    if "--check" in sys.argv:
        assert data["pads"] == pads
    else:
        data["pads"] = pads
        (root / "life.bin").write_bytes(
            gzip.compress(
                json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(),
                mtime=0,
            )
        )
