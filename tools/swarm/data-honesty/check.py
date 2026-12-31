"""Verify the packed Singapore layers and the SHA of the audited bus input. Run from the project root."""
from gzip import decompress
from hashlib import sha256
from json import loads
from pathlib import Path

def read(path):
    return loads(Path(path).read_bytes())

def pack(name):
    return loads(decompress(Path(f'public/map/{name}.bin').read_bytes()))

chunks = pack('overview')['chunks']
assert (len(chunks), len(pack('sky')['sky']), sum(len(pack(k)['b']) for k in chunks)) == (279, 129861, 129861)
assert (len(pack('housing')), len(pack('roofline')), len(pack('rows')[1])) == (10239, 15727, 7176)
assert len(read('public/map/cbd.json')['sites']) == 46
assert len(read('src/mall-plans.json')) == 29 and 'canopy' in read('src/orchard.json')
road = pack('expressways')
exits = [exit for route in road['routes'] for exit in route['exits']]
assert (len(road['routes']), len(exits), sum(bool(e[1]) for e in exits)) == (20, 210, 207)
assert (len(road['elevated']), len({row[0] for row in road['arteries']}), len(read('src/street-files.json'))) == (143, 304, 193)
life = pack('life')
assert (len(life['stops']), len(life['calls']), sum(map(len, life['calls'].values()))) == (5208, 4722, 23005)
assert sum(map(len, pack('turns')['matches'].values())) == 22921
assert sha256(Path('public/map/life.bin').read_bytes()).hexdigest() == read('tools/swarm/bus-check/mismatches.json')['lifeSha256']
air = read('src/changi.json')
assert [len(air[k]) for k in ('terminals', 'works', 'strips', 'taxi', 'aprons', 'parking')] == [4, 2, 3, 796, 179, 298]
assert [sum(len(t[k]) for t in air['terminals']) for k in ('gates', 'bridges')] == [132, 87]
mrt = read('src/mrt.json')
assert [len(mrt[k]) for k in ('platforms', 'gates', 'names')] == [41, 185, 123]
assert {r['key'][:2] for r in mrt['lines']} == {'NS', 'EW', 'CG'}
print('Pack counts and bus audit input match the layer inventory.')
