from pathlib import Path
from collections import Counter
import json, gzip, math, sys
from shapely import Polygon, Point, LineString
from shapely.validation import explain_validity

count = Counter()
lc = Counter()
ac = Counter()
opening = Counter()
sample = []
invalid = Counter()
for source in sorted(Path(sys.argv[1]).glob("*.bin")):
    i, j = map(int, source.stem.split("_"))
    c = json.loads(gzip.decompress(source.read_bytes()))

    def check(r):
        assert len(r) % 2 == 0 and len(r) >= 4 and all(math.isfinite(u) for u in r)
        for a, b in zip(r[::2], r[1::2]):
            assert (
                i * 2048 - 1300 <= a <= (i + 1) * 2048 + 1300
                and j * 2048 - 1300 <= b <= (j + 1) * 2048 + 1300
            )

    def near(r):
        line = LineString(zip(r[::2], r[1::2]))
        assert line.length > 0
        return line.distance(Point(-2620, 61)) < 125

    for k, rows in c.items():
        count[k] += len(rows)
        for idx, r in enumerate(rows):
            if k in ["lane", "kerb", "cross", "foot", "link", "rail"]:
                if k == "lane":
                    lc[r[0]] += 1
                    r = r[1:]
                check(r)
                if k == "link" and not Polygon(zip(r[::2], r[1::2])).is_valid:
                    invalid[k] += 1
                if near(r):
                    opening[k] += 1
            if k == "rd":
                for p in r:
                    check(p)
                g = Polygon(
                    *[zip(r[0][::2], r[0][1::2]), [zip(p[::2], p[1::2]) for p in r[1:]]]
                )
                if not g.is_valid:
                    invalid[k] += 1
                    if len(sample) < 4:
                        sample.append([source.stem, idx, explain_validity(g)])
                if near(r[0]):
                    opening[k] += 1
            if k == "arrow":
                assert len(r) == 4 and 0 <= r[2] < 360 and isinstance(r[3], str)
                ac[r[3]] += 1
            if k == "bus":
                assert len(r) == 4 and 0 <= r[2] < 360 and isinstance(r[3], str)
                q = c["shelter"][idx]
                if q:
                    check(q)
                    roof = Polygon(zip(q[::2], q[1::2]))
                    assert roof.is_valid and abs(roof.area - 9.4 * 2.6) < 0.3
                else:
                    count["no roof"] += 1
            if k == "bollard":
                assert len(r) == 2
            if (
                k in ["bus", "bollard", "arrow"]
                and math.hypot(r[0] + 2620, r[1] - 61) < 125
            ):
                opening[k] += 1
            if k == "signals":
                assert isinstance(r, int) and 0 <= r < len(c["cross"])
print(count)
print("lane codes", dict(lc))
print("arrows", dict(ac))
print("opening", opening)
print("invalid", invalid, sample)
assert not invalid, sample
