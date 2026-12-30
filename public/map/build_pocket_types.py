"""Retain the surveyed HDB block types past the street tile horizon.

Run python3 public/map/build_pocket_types.py after rebuilding the world tiles.
Only the two less common HDB variants need an index. The sky index already
locates slab blocks and car parks. See HDB.txt and CREDITS.txt for attribution.
"""
import gzip
import json
from pathlib import Path

base = Path(__file__).resolve().parent


def load(name):
    with gzip.open(base / (name + ".bin"), "rt") as stream:
        return json.load(stream)


def main():
    sky = load("sky")["sky"]
    newer = []
    point = []
    for tile in load("overview")["chunks"]:
        for _, kind, _, _, idx in load(tile)["b"]:
            if sky[idx][8] in (4, 5, 6):
                assert kind in ("hdb-point", "hdb-slab", "hdb-new")
            if sky[idx][8] == 13:
                assert kind == "carpark"
            if kind == "hdb-new":
                newer.append(idx)
            if kind == "hdb-point":
                point.append(idx)

    # Store positive gaps. This costs less than three KB compressed.
    def deltas(seq):
        ids = sorted(seq)
        return [x - y for x, y in zip(ids, [0] + ids)]

    text = json.dumps([deltas(newer), deltas(point)], separators=(",", ":"))
    target = base.parent.parent / "src" / "pocket-blocks.json"
    target.write_text(text + "\n")
    print(len(newer), "modern and", len(point), "point blocks,", len(gzip.compress(text.encode())), "bytes compressed")


if __name__ == "__main__":
    main()
