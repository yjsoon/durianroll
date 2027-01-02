"""Build the busy-place table that sizes Durian Roll's walking crowds.

python3 -B public/map/build_crowds.py RIDERSHIP MRT_EXITS BUS_CSV
See CROWDS.txt for the inputs, licences and assumptions. Standard library only.
"""

import argparse
import csv
import gzip
import json
import math
import re
import struct
from array import array
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parent
# Average weekday hours compared: lunch by day, dinner once the lights are on.
periods = (12, 13), (19, 20)
# Everyone who has tapped out near a place and not yet tapped back in is still
# around it. About a quarter of them are out on the pavement at any time.
outside = 0.25
# Level 99 is this many people an hour. Only the very busiest places reach it.
full = 15000
weekdays = 22  # October 2026 had no weekday public holiday.


def unpack(path):
    """The first table of a Straits Rush layer pack, as plain records."""
    pack = path.read_bytes()
    if pack[:4] != b"SRGB":
        raise SystemExit("Not a Straits Rush data pack")
    start, size = struct.unpack_from("<II", pack, 16)
    data = gzip.decompress(pack[start : start + size])
    length = struct.unpack_from("<I", data)[0]
    body = json.loads(data[4 : 4 + length])["body"]
    base = (4 + length + 7) // 8 * 8
    types = dict(u8="B", i8="b", u16="H", i16="h", u32="I", i32="i", f32="f", f64="d")

    def column(ref):
        values = array(types[ref[0]])
        at = base + ref[1]
        values.frombytes(data[at : at + ref[2] * values.itemsize])
        return values

    def table(t):
        rows = [{} for _ in range(t["n"])]
        for key, kind, *rest in t["cols"]:
            if kind == "c":
                values = [rest[0]] * t["n"]
            elif kind == "r":
                values = rest[0]
            elif kind == "d":
                values = [rest[0][i] if i < len(rest[0]) else None for i in column(rest[1])]
            elif kind == "n":
                values = [v / rest[1] for v in column(rest[0])]
            elif kind == "e":
                values = [row[rest[0]] if v is None else v for row, v in zip(rows, rest[1])]
            elif kind == "o":
                records = iter(table(rest[1]))
                values = [next(records) if v else None for v in column(rest[0])]
            else:
                raise SystemExit("Unknown column " + kind)
            for row, value in zip(rows, values):
                row[key] = value
        return rows

    return table(body["sets"]["stations"]["table"])


def level(people):
    return min(99, round(99 * math.sqrt(max(0, people) / full)))


def levels(tap_in, tap_out, stay):
    result = []
    for hours in periods:
        passing = sum(tap_in[h] + tap_out[h] for h in hours) / len(hours)
        # The service day starts at four in the morning.
        present = sum(tap_out[h] - tap_in[h] for h in range(4, hours[0]))
        result.append(level(passing + stay * max(0, present)))
    return result


def rail(ridership, exits):
    doors = defaultdict(list)
    for f in json.loads(exits.read_bytes())["features"]:
        name = re.sub(r" (MRT|LRT) STATION$", "", f["properties"]["STATION_NA"].strip())
        lon, lat = f["geometry"]["coordinates"][:2]
        x, z = (lon - 103.856) * 111291.6, (lat - 1.285) * -110574.6
        doors[re.sub("[^a-z0-9]+", "-", name.lower())].append((round(x), round(z)))
    result, missing = [], []
    for s in unpack(ridership):
        points = []
        # Two escalators at one corner are one busy place.
        for p in sorted(doors.pop(s["id"], [])):
            if all(math.dist(p, q) > 45 for q in points):
                points.append(p)
        # Stations that opened after the count only have an estimate. Leave
        # them at the ordinary crowd.
        if s["estimated"]:
            continue
        if not points:
            missing.append(s["id"])
            continue
        day = s["weekday"]
        result.append([*levels(day["tapIn"], day["tapOut"], outside), *sum(points, ())])
    print("Stations", len(result), "no mapped exit", missing, "no count", sorted(doors))
    return result


def buses(volume, stops):
    taps = defaultdict(lambda: ([0] * 24, [0] * 24))
    with volume.open(newline="") as f:
        for row in csv.DictReader(f):
            if row["DAY_TYPE"] != "WEEKDAY" or not row["TIME_PER_HOUR"]:
                continue
            for code in row["PT_CODE"].split("/"):
                hour = int(row["TIME_PER_HOUR"]) % 24
                taps[code.zfill(5)][0][hour] += int(row["TOTAL_TAP_IN_VOLUME"]) / weekdays
                taps[code.zfill(5)][1][hour] += int(row["TOTAL_TAP_OUT_VOLUME"]) / weekdays
    result = []
    for x, z, code, name, *_ in stops:
        # Interchanges and the busiest stops. Bus riders mostly walk on or
        # change, so only the people passing through count.
        day, night = levels(*taps[code], 0)
        if max(day, night) >= 20:
            result.append([day, night, round(x), round(z)])
            if day >= 40:
                print("Busy stop", code, name, day, night)
    print("Bus stops", len(result))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("ridership", "exits", "buses"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    life = json.loads(gzip.decompress((root / "life.bin").read_bytes()))
    # NEA publishes stalls, not diners. Use the size of each food centre.
    most = max(stalls for *_, stalls in life["centres"])
    food = []
    for x, z, name, stalls in life["centres"]:
        # A centre with no stall count keeps its ordinary crowd.
        if not stalls:
            continue
        size = round(99 * math.sqrt(stalls / most))
        food.append([size, size, round(x), round(z)])
    table = {
        "rail": rail(args.ridership, args.exits),
        "bus": buses(args.buses, life["stops"]),
        "food": food,
    }
    output = root.parents[1] / "src" / "crowds.json"
    output.write_text(json.dumps(table, separators=(",", ":")) + "\n")
    print(output.stat().st_size, "bytes,", len(gzip.compress(output.read_bytes())), "gzipped")
