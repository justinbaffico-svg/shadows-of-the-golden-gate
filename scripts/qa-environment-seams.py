"""Find supported station pairs on opposite sides of zone boundaries, using completed capture ledgers."""
import collections
import gzip
import json
import math
from pathlib import Path

root=Path('docs/qa/environment/ledger')
output=collections.defaultdict(list)
for path in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
    m=json.loads(path.read_text())
    for tier in ('laptop','mobile'):
        cells=collections.defaultdict(list)
        pairs=collections.defaultdict(list)
        for z in m['zones']:
            zone=z['zoneId']
            f=next(f for f in sorted(root.glob(f'{zone}-{tier}-*.gz')) if '-walk.' not in f.name and '-seam.' not in f.name and '-closure.' not in f.name)
            d=json.load(gzip.open(f))
            eyes={tuple(p['eye']) for p in d['poses'] if 'walk/' in p['id']}
            for eye in sorted(eyes):
                x,y,z=eye
                for dx in (-1,0,1):
                    for dz in (-1,0,1):
                        for other,p in cells[int(x//1.5)+dx,int(z//1.5)+dz]:
                            if other==zone:continue
                            dist=math.dist(p,eye)
                            if dist<=1.5 and abs(y-p[1])<=.31:pairs[other,zone].append((dist,p,eye))
                cells[int(x//1.5),int(z//1.5)].append((zone,eye))
        for (a,b),candidates in pairs.items():
            selected=[]
            for dist,p,q in sorted(candidates):
                if any(math.dist(p,prior)<5 for prior in selected):continue
                selected.append(p)
                for u,e,o in [(a,p,q),(b,q,p)]:
                    for i in range(8):
                        angle=math.pi*i/4
                        output[tier+'/'+u].append(dict(id=f'{a}/{b}/{len(selected)}/{i}',eye=e,
                            other=o,dir=[round(math.sin(angle),4),-.16,round(-math.cos(angle),4)]))
print(json.dumps(output,separators=(',',':')))
