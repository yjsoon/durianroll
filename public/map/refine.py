"""Add footprint-oriented distant buildings and a terrain grid to the public map.
Usage: python refine.py path/to/fly-around-sg
Requires NumPy.
"""

import gzip, json, math, sys
from pathlib import Path
import numpy as np

p = Path("public/map")


def read(name):
    return json.load(gzip.open(p / (name + ".bin")))


def dump(name, d):
    (p / (name + ".bin")).write_bytes(
        gzip.compress(
            json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode(),
            compresslevel=7,
            mtime=0,
        )
    )


sky = read("sky")["sky"]
for key in read("overview")["chunks"]:
    for height, facade, name, ring, i in read(key)["b"]:
        # Project onto the longest facade. Keep the original AABB and stable ID for collision.
        a = list(zip(ring[::2], ring[1::2]))
        x, z = max(
            ((x - u, z - v) for (x, z), (u, v) in zip(a, a[1:] + a[:1])),
            key=lambda t: t[0] ** 2 + t[1] ** 2,
        )
        r = math.atan2(z, x)
        c = math.cos(r)
        s = math.sin(r)
        u = [x * c + z * s for x, z in a]
        v = [-x * s + z * c for x, z in a]
        area = abs(sum(x * w - z * y for (x, z), (y, w) in zip(a, a[1:] + a[:1]))) * 0.5
        w = max(1, max(u) - min(u))
        d = max(1, max(v) - min(v))
        f = max(0.55, min(1, math.sqrt(area / (w * d))))
        # Carry land use and housing typology through to the wide view. The
        # subdivision by index only selects variations in the painted finishes.
        l, t = sky[i][:2]
        kind = 0
        if facade.startswith("landed") or facade == "bungalow":
            kind = 1 + i % 3
        if facade.startswith("hdb"):
            kind = 4 + i % 3
        if (
            (facade.startswith("hdb") or facade == "condo")
            and 7 < height < 18
            and -3010 < l < -2380
            and -160 < t < 369
        ):
            kind = 7
        elif facade in {"office", "glass", "hotel"} or (
            facade == "misc" and height >= 63
        ):
            kind = 8 + i % 3
        elif facade in {"factory", "warehouse", "farm", "transport"}:
            kind = 11
        elif facade == "condo":
            kind = 12
        elif facade == "carpark":
            kind = 13
        elif facade in {"school", "hospital"}:
            kind = 14
        elif facade == "shophouse":
            kind = 15
        sky[i] = sky[i][:5] + [
            round(max(1, w * f)),
            round(max(1, d * f)),
            round(-math.degrees(r)) % 180,
            kind,
        ]
dump("sky", {"sky": sky})
raw = Path(sys.argv[1]) / "public/island/terrain.bin"
height = np.frombuffer(gzip.decompress(raw.read_bytes()), dtype="<i2").reshape(
    (1175, 1813)
)
# 120 m sample spacing. Elevation remains in metres.
dump("relief", {"h": np.rint(height[::4, ::4] / 10).astype(int).tolist()})
