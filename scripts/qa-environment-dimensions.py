"""Screen assemblies for human-scale outliers and sample both ends of each marked flight.

Run in Blender from the repository root after qa-environment-measure.py. Metres, Y up.
The scale intervals are art review ranges for single functional objects, not building standards.
"""
import gzip
import json
import math
import re
import runpy
from pathlib import Path

audit = runpy.run_path('scripts/qa-environment-measure.py')
root = Path('docs/qa/environment/measurements')
ranges = {
    'door leaf': (r'^DOOR_', 1.65, 3.3),
    'chair': (r'^(?:.*_)?(?:chair|stool)(?:_\d+)?$', .35, 1.5),
    'railing': (r'^(?:guardrail|handrail|railing)(?:_\d+)?$', .65, 1.5),
    'vehicle': (r'^(?:car|cable_car|sedan)(?:_\d+)?$', 1.1, 4.2),
    'human figure': (r'^(?:person|pedestrian|figure)(?:_\d+)?$', 1.35, 2.15),
}
for path in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
    m = json.loads(path.read_text())
    level = m['levelId']
    prior = json.load(gzip.open(root/(level+'.json.gz')))['tiers']
    verts, faces, owners, groups, _, _ = audit['read_triangles'](level)
    supports = {s['id']:s for s in m['nav']['supports']}
    result = {}
    for tier, source in prior.items():
        allowed = set(groups) - (set(m['tierNodes']['laptopOnly']) if tier=='mobile' else set())
        cast = audit['Cast'](verts,faces,owners,groups,allowed)
        flights, scale = [], []
        for o in source['objects']:
            for category,(pattern,low,high) in ranges.items():
                if re.search(pattern,o['name']) and (category != 'door leaf' or not re.search('hatch|trapdoor|gate',o['name'],re.I)):
                    height = o['size'][1]
                    scale.append([category,o['name'],height,[low,high],height<low or height>high])
                    break
        for flight in source['flights']:
            ids = flight['treads']
            ends=[]
            for i,j in [(0,1),(-1,-2)]:
                point = source['supports'][ids[i]]['at']
                other = source['supports'][ids[j]]['at']
                s = supports[ids[i]]
                axis = 0 if abs(point[0]-other[0])>abs(point[2]-other[2]) else 2
                sign = 1 if point[axis]>other[axis] else -1
                edge = s['maxXZ' if sign==1 else 'minXZ'][axis//2]
                samples=[]
                for offset in [.005,.04,.09,.18,.35]:
                    probe = point.copy()
                    probe[axis] = edge+sign*offset
                    probe[1] += .40
                    hit=cast.ray(probe,(0,-1,0),4,accept=lambda name,n:n.y>.30)
                    samples.append([offset,hit,round(point[1]-hit[2][1],4) if hit else None])
                ends.append(samples)
            heights=flight['topY']
            risers=[round(b-a,4) if a is not None and b is not None else None for a,b in zip(heights,heights[1:])]
            flights.append({'flight':flight['flight'],'endProbes':ends,'risers':risers})
        result[tier]={'flights':flights,'heightChecks':scale}
    (root/(level+'-dimensions.json.gz')).write_bytes(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0))
