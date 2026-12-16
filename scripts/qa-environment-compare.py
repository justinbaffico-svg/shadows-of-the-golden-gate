"""Compare every matching Mobile/Laptop pose using a 12 by 8 RGB thumbnail of its scene pixels.

Writes the four strongest spatially distinct candidates per zone/time. Labels, repeated headings
and multiple captures at the same camera position do not dominate the rankings.
"""
import gzip
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

root=Path('docs/qa/environment')
output=root/'captures'/'tier-comparisons'
output.mkdir(exist_ok=True)

def load(zone,tier,time):
    images={}
    for kind in ['','-walk','-closure','-seam']:
        path=root/'ledger'/f'{zone}-{tier}-{time}{kind}.json.gz'
        plan=json.load(gzip.open(path))
        w,h,per_row,per_sheet=(96,54,16,240) if kind in ['-walk','-closure'] else (160,90,10,100)
        for page,file in enumerate(plan['sheets']):
            with Image.open(root/file) as im:
                for tile,pose in enumerate(plan['poses'][page*per_sheet:(page+1)*per_sheet]):
                    key=(tuple(pose['eye']),tuple(pose['dir']))
                    if key in images:continue
                    x=tile%per_row*w
                    y=tile//per_row*(h+14)
                    bounds=(x,y,x+w,y+h)
                    small=im.crop(bounds).resize((12,8),Image.Resampling.BOX)
                    images[key]=(np.asarray(small,dtype=np.int16),file,bounds,pose['id'])
    return images

results=[]
for path in sorted((root/'ledger').glob('zone_*-mobile-*.json.gz')):
    zone,_,time=path.name.removesuffix('.json.gz').split('-',2)
    if '-' in time:continue
    left=load(zone,'mobile',time)
    right=load(zone,'laptop',time)
    shared=left.keys() & right.keys()
    ranked=sorted(((float(np.abs(left[k][0]-right[k][0]).mean()),k) for k in shared),reverse=True)
    picks=[]
    for delta,key in ranked:
        if all(math.dist(key[0],p[1][0])>2 for p in picks):
            picks.append((delta,key))
            if len(picks)==4:break
    montage=Image.new('RGB',(640,210*len(picks)))
    draw=ImageDraw.Draw(montage)
    entries=[]
    for row,(delta,key) in enumerate(picks):
        row_data=[]
        for col,data in enumerate((left,right)):
            _,file,bounds,identifier=data[key]
            with Image.open(root/file) as im:
                montage.paste(im.crop(bounds).resize((320,180)),(col*320,row*210))
            draw.text((col*320+3,row*210+183),('Mobile' if col==0 else 'Laptop')+'  '+identifier[:33],fill='white')
            row_data.append([file,bounds,identifier])
        entries.append({'meanRgbDifference':round(delta,2),'eye':key[0],'dir':key[1],'tiles':row_data})
    montage.save(output/f'{zone}-{time}.webp',quality=86)
    results.append({'zone':zone,'time':time,'matchedPoses':len(shared),'selected':entries})
(root/'measurements/tier-comparisons.json.gz').write_bytes(gzip.compress(json.dumps(results,separators=(',',':')).encode(),mtime=0))
print(len(results),'zone/time pairs;',sum(r['matchedPoses'] for r in results),'matched poses')
