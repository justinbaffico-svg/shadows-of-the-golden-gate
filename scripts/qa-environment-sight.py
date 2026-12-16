"""Measure the GLB surfaces seen along captured sightlines. Run with Blender after the capture.
Use QA_TARGETS for additional eye/look witnesses (a JSON array with id, zone, eye, look, tier).
"""
import collections
import gzip
import json
import math
import os
from pathlib import Path
import runpy

from mathutils import Vector

api=runpy.run_path('scripts/qa-environment-measure.py')
root=Path('docs/qa/environment')
targets=json.loads(Path(os.environ['QA_TARGETS']).read_text()) if 'QA_TARGETS' in os.environ else []
results={}
for path in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
    m=json.loads(path.read_text())
    zones={z['zoneId'] for z in m['zones']}
    if targets and not any(t['zone'] in zones for t in targets):continue
    v,f,o,g,parts,_=api['read_triangles'](m['levelId'])
    for zone in sorted(zones):
        if targets and not any(t['zone']==zone for t in targets):continue
        for tier in ('mobile','laptop'):
            if targets:
                views=[t for t in targets if t['zone']==zone and t['tier']==tier]
            else:
                files=[p for p in sorted((root/'ledger').glob(f'{zone}-{tier}-*.json.gz')) if '-walk.' not in p.name and '-seam.' not in p.name and '-closure.' not in p.name]
                if not files:continue
                plan=json.load(gzip.open(files[0])); views=[]
                for i,p in enumerate(plan['poses']):
                    views.append({**p,'n':i+1,'time':plan['time'],'zone':zone,'tier':tier})
            if not views:continue
            # Only evaluate chunks eligible from the requested zone. Actual finding captures
            # additionally check the live renderer, which applies eye bands and reactive props.
            active={n for c in m['chunks'] if zone in c['visibleFromZones'] for n in c['nodes']}
            if tier=='mobile':active-=set(m['tierNodes']['laptopOnly'])
            cast=api['Cast'](v,f,o,g,active)
            key=f'{zone}-{tier}'
            result=[]
            for p in views:
                eye=Vector(p['eye']);dr=Vector(p['dir']) if 'dir' in p else Vector(p['look'])-eye
                dr.normalize()
                right=dr.cross(Vector((0,1,0))).normalized()
                up=right.cross(dr).normalized()
                grid=[cast.ray(eye,dr+right*x+up*y,260) for x in (-.78,0,.78) for y in (-.42,0,.42)]
                center=grid[4]
                r={'near':sum(bool(h and h[0]<.40) for h in grid),'clear':sum(h is None for h in grid),
                   'back':sum(bool(h and Vector(h[4]).dot(dr)>0) for h in grid),'mid':center}
                if targets:
                    r['pixels']=[]
                    for x,y in p.get('pixels',[]):
                        scale=math.tan(math.radians(62/2))
                        ray=dr+right*((2*x/1280-1)*scale*16/9)+up*((1-2*y/720)*scale)
                        r['pixels'].append([x,y,cast.ray(eye,ray,260)])
                    results[p['id']]=r
                else:
                    result.append([p['n'],r['near'],r['clear'],r['back'],center[:4] if center else None])
            if not targets:
                with (root/'measurements'/(key+'-sight.json.gz')).open('wb') as fh:
                    fh.write(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0))
if targets:
    output=Path(os.environ.get('QA_OUTPUT',os.environ['QA_TARGETS']+'.hits.json'))
    payload=json.dumps(results,separators=(',',':')).encode()
    output.write_bytes(gzip.compress(payload,mtime=0) if output.suffix=='.gz' else payload)
