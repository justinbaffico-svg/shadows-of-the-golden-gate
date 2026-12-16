"""Build ordered free-roam perimeter stations from the marker solids, supports and zone volumes.

Requires Shapely 2. Use stdout as the capture planner's input. Coordinates are three.js metres.
"""
import collections
import json
import math
import re
from pathlib import Path

from shapely.geometry import box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

def rect(lo, hi, margin=0):
    return box(lo[0]-margin, lo[-1]-margin, hi[0]+margin, hi[-1]+margin)

def polygons(shape):
    if shape.geom_type == 'Polygon':
        yield shape
    elif hasattr(shape, 'geoms'):
        for part in shape.geoms:
            yield from polygons(part)

def stations(markers, zone):
    result = []
    solids = markers['nav']['solids']
    floors = collections.defaultdict(list)
    for floor in markers['nav']['supports']:
        floors[floor['y']].append(rect(floor['minXZ'], floor['maxXZ']))
    ring_id = 0
    for y, faces in floors.items():
        volumes = [rect(v['min'], v['max']) for v in zone['volumes'] if v['min'][1] <= y+.5 <= v['max'][1]]
        if not volumes:
            continue
        # Erode the union as a whole so shared edges and narrow stair treads stay connected.
        neighbours = unary_union([f for h, fs in floors.items() if abs(h-y) <= .302 for f in fs])
        footprint = unary_union(faces).intersection(neighbours.buffer(-.27, join_style='mitre'))
        blockers = [rect(s['min'], s['max'], .27) for s in solids
                    if s['min'][1] < y+1.8 and s['max'][1] > y+.012 and s['id'] not in markers.get('omit', [])]
        region = footprint.intersection(unary_union(volumes)).difference(unary_union(blockers))
        for poly in polygons(region):
            if poly.area < .012:
                continue
            poly = orient(poly.simplify(.009, preserve_topology=True), sign=1)
            for ring in [poly.exterior, *poly.interiors]:
                ring_id += 1
                corners = list(ring.coords)
                for (x,z),(xx,zz) in zip(corners,corners[1:]):
                    dx,dz = xx-x,zz-z
                    length = math.hypot(dx,dz)
                    if length < .015:
                        continue
                    count = max(2, math.ceil(length/1.5))
                    for i in range(count):
                        t = i/count
                        result.append([round(x+t*dx,3), round(y+1.622,3), round(z+t*dz,3),
                                       round(dz/length,3), round(-dx/length,3), i == 0, ring_id])
    return result

if __name__ == '__main__':
    result = {"mobile": {}, "laptop": {}}
    registry = Path("src/levels/registry.ts").read_text()
    for path in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
        m = json.loads(path.read_text())
        block = registry.split(m['levelId'] + ': {', 1)[-1].split('\n  level_', 1)[0]
        omit = re.search(r'mobileOmitSolids: \[(.*?)\]', block, re.S)
        for tier in result:
            m['omit'] = re.findall(r'"([^"]+)"', omit[1]) if tier == 'mobile' and omit else []
            for z in m['zones']:
                result[tier][z['zoneId']] = stations(m,z)
    print(json.dumps(result,separators=(',',':')))
