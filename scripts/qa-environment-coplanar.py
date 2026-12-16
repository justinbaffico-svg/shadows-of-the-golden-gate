"""Reuse the repo's triangle clipping and burial tests, per tier, plus exact duplicate mesh tests."""
import collections
import gzip
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0,'tools/blender')
import check_level as check

root=Path('docs/qa/environment/measurements')
for p in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
    m=json.loads(p.read_text());data,blob=check.read_glb('public/assets/levels/'+m['levelId']+'.glb',True)
    report={}
    for tier in ('mobile','laptop'):
        hidden=set(m['tierNodes']['ultraOnly'])
        if tier=='mobile':hidden.update(m['tierNodes']['laptopOnly'])
        eligible={**data,'nodes':[n for n in data['nodes'] if n['name'] not in hidden]}
        signatures=collections.defaultdict(list)
        for node,mat,tris in check.glb_triangles(eligible,blob):
            ordered=sorted(tuple(sorted(tuple(round(c,4) for c in v) for v in t)) for t in tris)
            digest=hashlib.sha256(repr(ordered).encode()).hexdigest()
            signatures[digest].append([node,mat])
        report[tier]={'identicalPrimitives':[v for v in signatures.values() if len(v)>1],
                      'overlaps':[row for row in check.find_coplanar(eligible,blob) if row['area']>.0001]}
    file=root/(m['levelId']+'-coplanar.json.gz')
    file.write_bytes(gzip.compress(json.dumps(report,separators=(',',':')).encode(),mtime=0))
    print(m['levelId'],flush=True)
