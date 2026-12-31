"""Offline slice of the southwest-facing quay. See SOURCES.txt (ODbL 1.0)."""
import gzip
import json
import math
from pathlib import Path

port = json.load(gzip.open('public/map/harbour.bin'))
land = json.load(gzip.open('public/map/overview.bin'))['land'][0]
edge = list(zip(land[::2], land[1::2]))
a, b = edge[edge.index((-7850, 3317))-1:edge.index((-7850, 3317))+1]
length = math.dist(a, b)
dx, dz = [(u-v)/length for u, v in zip(a, b)]

def along(i):
    _, x, z, heading, *_ = port['cranes'][i]
    assert heading == 2096
    return (x/10-b[0])*dx + (z/10-b[1])*dz

mid = along(319)
data = dict(origin=[round(b[0]+mid*dx, 3), round(b[1]+mid*dz, 3)],
            axis=[round(dx, 7), round(dz, 7)],
            cranes=[round(along(i)-mid, 2) for i in range(312, 323)])
Path('public/swarm/container-port/quay.json').write_text(json.dumps(data)+'\n')
