"""Read life.bin and compare it to pinned LTA DataMall API snapshots."""

import gzip
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
BASE = 'https://raw.githubusercontent.com/cheeaun/sgbusdata/f0a21cb91f57a3949088f128cc2d30f5cdf0abec/data/v1/raw/'
SOURCES = {key: BASE + f'bus-{key}.datamall.json' for key in ('stops', 'routes')}
LICENCE = 'https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html'
# West, east, north, south in the game's local metres.
AREAS = {
    'Tiong Bahru': (-3700, -1900, -800, 550),
    'Orchard': (-3500, -650, -2600, -1200),
    'Marina Bay': (-850, 1250, -950, 1250),
}


def download(key, digest):
    with urlopen(SOURCES[key], timeout=60) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f'Unexpected {key} snapshot')
    return json.loads(data)


def area(x, z):
    for name, (west, east, north, south) in AREAS.items():
        if west <= x <= east and north <= z <= south:
            return name


def headsign(name, loop):
    # Display convention from public/map/build_life.py, not an LTA sign claim.
    name = name.replace('Airport Ter ', 'Airport T')
    for suffix in (' Int', ' Ter', ' Temp'):
        name = name.removesuffix(suffix)
    name = name.replace('Promenade Stn/Pan Pacific', 'Promenade').strip().upper()
    return name + (' LOOP' if loop else '')


def route_calls(stops, routes, service, platforms):
    # Pin neighbouring calls as independent evidence of direction. In the
    # game the stop list carries a destination, but no ordered itinerary.
    names = {row['BusStopCode']: row['Description'] for row in stops}
    runs = defaultdict(list)
    for row in routes:
        if row['ServiceNo'] == service:
            runs[row['Direction']].append((row['StopSequence'], row['BusStopCode']))
    calls = []
    for direction, rows in sorted(runs.items()):
        codes = [code for _, code in sorted(rows)]
        for i, code in enumerate(codes[1:-1], 1):
            if code in platforms:
                calls.append(dict(direction=direction, code=code,
                                  previous=codes[i-1], following=codes[i+1],
                                  destination=headsign(names[codes[-1]], codes[-1] == codes[0])))
    if len(calls) != len(platforms) or set(platforms) != {c['code'] for c in calls}:
        raise ValueError(f'Expected one call per platform on service {service}')
    return dict(service=service, calls=calls)


def audit(game, stops, routes):
    reference = {}
    for row in stops:
        x = round((row['Longitude'] - 103.856) * 111291.6, 1)
        z = round((1.285 - row['Latitude']) * 110574.6, 1)
        reference[row['BusStopCode']] = [x, z, row['Description'], row['RoadName']]

    patterns = defaultdict(list)
    for row in routes:
        patterns[row['ServiceNo'], row['Direction']].append((row['StopSequence'], row['BusStopCode']))
    numbers = defaultdict(set)
    ends = defaultdict(lambda: defaultdict(set))
    for (number, direction), sequence in patterns.items():
        codes = [code for _, code in sorted(sequence)]
        terminal = codes[-1]
        sign = headsign(reference[terminal][2], codes[0] == terminal)
        for code in codes:
            numbers[code].add(number)
        for code in codes[1:-1]:
            ends[code][number].add((direction, terminal, sign))

    directory = {code: [x, z, name, road, services.split()]
                 for x, z, code, name, services, road in game['stops']}
    ambient = {code: (number, sign) for road in game['roads'] for _, code, number, sign in road[4]}
    counts = {name: dict(gameStops=0, sourceStops=0, listings=0, choices=0, defaults=0) for name in AREAS}
    changes = []
    for code in sorted(reference.keys() | directory.keys()):
        src, got = reference.get(code), directory.get(code)
        region = (src and area(*src[:2])) or (got and area(*got[:2]))
        if not region:
            continue
        stats = counts[region]
        stats['gameStops'] += bool(got)
        stats['sourceStops'] += bool(src)

        def compare(field, before, after, **evidence):
            if before != after:
                changes.append(dict(area=region, code=code, field=field, before=before, after=after, **evidence))

        if not src or not got:
            compare('stop', got, src and [*src, sorted(numbers[code])])
            continue
        for i, field in [(2, 'name'), (3, 'road')]:
            if got[i].casefold() != src[i].casefold():
                compare(field, got[i], src[i])
        if math.dist(got[:2], src[:2]) > 4:
            compare('position', got[:2], src[:2])
        stats['listings'] += len(got[4])
        compare('services', sorted(got[4]), sorted(numbers[code]))

        if code not in game['calls'] and code not in ambient:
            continue  # Directory-only stops do not promise a simulated arrival.
        expected = {}
        for number, options in ends[code].items():
            signs = {sign for _, _, sign in options}
            if len(signs) == 1:
                expected[number] = signs.pop()
        actual = defaultdict(list)
        for index in game['calls'].get(code, []):
            number, sign = game['panels'][index]
            actual[number].append(sign)
            stats['choices'] += 1
        for number in sorted(actual.keys() | expected.keys()):
            compare('choices', actual[number], [expected[number]] if number in expected else [],
                    service=number, patterns=sorted(ends[code][number]))
        if code in ambient:
            stats['defaults'] += 1
            number, sign = ambient[code]
            compare('defaultSign', sign, expected.get(number), service=number,
                    patterns=sorted(ends[code][number]))
    return counts, changes


if __name__ == '__main__':
    raw = (HERE.parents[2] / 'public/map/life.bin').read_bytes()
    stops = download('stops', '78d8051a264e7e840a0d0995721b081cd6d0632e30fbfb057fe690f37cafa3b3')
    routes = download('routes', 'cd9f63adb473b56dc97cd005b79f8be1ebf120cfa9049aae3399db7a06a42b38')
    counts, changes = audit(json.loads(gzip.decompress(raw)), stops, routes)
    metadata = dict(source='LTA DataMall BusStops and BusRoutes via SG Bus Data, accessed 2026-12-31',
                    licence=LICENCE, urls=SOURCES, lifeSha256=hashlib.sha256(raw).hexdigest())
    report = dict(metadata, areas=AREAS, counts=counts, mismatchCount=len(changes), mismatches=changes)
    patch = dict(metadata, edits=[{k: v for k, v in change.items() if k not in ('patterns', 'area')}
                                  for change in changes])
    pair = route_calls(stops, routes, '33', ['10141', '10149'])
    for name, result in [('mismatches', report), ('patch', patch), ('service33', pair)]:
        (HERE / f'{name}.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(counts, len(changes), 'mismatches')
