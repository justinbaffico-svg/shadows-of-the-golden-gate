"""Read-only Blender audit. Run from repo root with blender -b -P scripts/qa-environment-measure.py.

Reruns level authoring in memory to recover names lost at material batching. Intersects shipped
GLB triangles (three.js axes, metres), using original names only when the three vertices agree.
"""
import collections
import gzip
import json
import math
from pathlib import Path
import re
import runpy
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT/'tools/blender'))
import check_level as check
import sotgg_kit as kit

OUT = ROOT/'docs/qa/environment/measurements'
OUT.mkdir(parents=True, exist_ok=True)
DOWN = (0,-1,0)
UP = (0,1,0)
TIERS = ('mobile','laptop')
GROUND = re.compile(r'floor|land(ing|scape)|tread|ground|lawn|soil|terrain|pav(e|ing)|sidewalk|deck|road|apron|slab|plank|threshold|field|walk|asphalt|plaza|grass|garden|verge|platform|bluff|rock|dirt|sand|podium|terrace|base',re.I)
PROPS = re.compile(r'tree|cypress|eucalypt|pine|shrub|hedge|rock|boulder|lamp|post|chair|seat|bench|table|cabinet|bed_|stool|desk|sign|rail|fence|car_|vehicle|crate|trunk|stand|barrel|bollard|stair|planter|hydrant|kiosk|locker|shelf|bookcase',re.I)
WALL = re.compile(r'wall|facade|shell|ceiling|roof',re.I)
OPENING = re.compile(r'^DOOR_|window|sash|jamb',re.I)

def key(p):
    return tuple(round(x*10000) for x in p)

def rounded(p):
    return [round(x,4) for x in p]

def original_names(level):
    # Stop at the exporter boundary before the kit creates files or joins meshes.
    class Ready(Exception):
        pass
    def intercept(*args, **kwargs):
        raise Ready
    export = kit.export_level
    kit.export_level = intercept
    try:
        runpy.run_path(str(ROOT/'tools/blender/levels'/f'{level}.py'),run_name='__main__')
    except Ready:
        pass
    finally:
        kit.export_level=export
    bpy.context.view_layer.update()
    names=collections.defaultdict(set)
    for obj in bpy.data.objects:
        if obj.type!='MESH' or kit._is_marker(obj.name) or obj.name.startswith('PREVIEW_'):
            continue
        materials=obj.data.materials
        coords=[obj.matrix_world @ v.co for v in obj.data.vertices]
        coords=[key((v.x,v.z,-v.y)) for v in coords]
        for p in obj.data.polygons:
            group=obj.name if obj.name.startswith('DOOR_') or obj.get('sotgg_highlight') else (
                'STATIC_%s_%s_%s'%(obj.get('sotgg_chunk','level'),obj.get('sotgg_tier','mobile'),kit._sanitize(materials[p.material_index].name)))
            for i in p.vertices:
                names[group,coords[i]].add(obj.name)
    return names

def read_triangles(level):
    names=original_names(level)
    data,blob=check.read_glb(str(ROOT/'public/assets/levels'/f'{level}.glb'),with_bin=True)
    positions=[]; faces=[]; owners=[]; groups=[]; vertices=collections.defaultdict(set)
    duplicates={}; coincident=collections.Counter()
    for node,mat,tris in check.glb_triangles(data,blob):
        if '_ultra_' in node: continue
        indices={}
        for t in tris:
            keys=tuple(map(key,t))
            candidates=set.intersection(*(names.get((node,k),set()) for k in keys))
            name=next(iter(candidates)) if len(candidates)==1 else node
            indices_face=[]
            for p in t:
                if p not in indices:
                    indices[p]=len(positions);positions.append(p)
                indices_face.append(indices[p])
            faces.append(indices_face);owners.append(name);groups.append(node)
            vertices[name].update(t)
            tri_key=tuple(sorted(keys))
            if tri_key in duplicates and len(set(keys))==3:
                other=duplicates[tri_key]
                coincident[tuple(sorted((name,other)))]+=1
            else:
                duplicates[tri_key]=name
    return positions,faces,owners,groups,vertices,coincident

def midpoint(lo,hi):
    return [(a+b)/2 for a,b in zip(lo,hi)]

def bounds(verts):
    return [min(p[k] for p in verts) for k in range(3)],[max(p[k] for p in verts) for k in range(3)]

class Cast:
    def __init__(self, verts, faces, owners, groups, allowed):
        ix=[i for i,n in enumerate(groups) if n in allowed]
        self.owners=[owners[i] for i in ix]
        self.groups=[groups[i] for i in ix]
        self.tree=BVHTree.FromPolygons(verts,[faces[i] for i in ix],all_triangles=True)
    def ray(self,origin,direction,limit=80,skip=None,accept=None):
        start=Vector(origin); direction=Vector(direction).normalized()
        travel=0
        for _ in range(80):
            pos,n,i,dist=self.tree.ray_cast(start,direction,max(0,limit-travel))
            if pos is None: break
            travel+=dist
            name=self.owners[i]
            if name!=skip and (accept is None or accept(name,n)):
                return (round(travel,4),name,rounded(pos),self.groups[i],rounded(n))
            travel+=.001
            if travel>=limit: break
            start=pos+direction*.001
        return None

def floor_probes(name,pts,lo,hi,cast):
    # Test multiple contacts at the actual lowest vertices. Avoid an arbitrary bounding-box
    # centre as the only witness for a chair with four legs or a tree on uneven terrain.
    feet=sorted({(round(p[0],4),round(p[2],4)) for p in pts if p[1]<=lo[1]+.007})
    stride=max(1,math.ceil(len(feet)/12))
    sampled=feet[::stride]
    result=[]
    for x,z in sampled:
        # A foot can already be several centimetres inside the slab. Start above it and
        # take upward-facing surfaces. Starting below the deck would hit its underside.
        above=min(.9,max(.12,(hi[1]-lo[1])/2))
        hit=cast.ray((x,lo[1]+above,z),DOWN,80,name,lambda other,n:n.y>.35)
        if hit:
            result.append((round(lo[1]-hit[2][1],4),hit[1],hit[2]))
    return result

def inspect_level(m):
    level=m['levelId']
    verts,faces,owners,groups,parts,coincident=read_triangles(level)
    boxes={name:bounds(v) for name,v in parts.items()}
    by_name=collections.defaultdict(set)
    for name,group in zip(owners,groups):by_name[name].add(group)
    data={'level':level,'triangles':len(faces),'namedTriangles':sum(n!=g or n.startswith('DOOR_') for n,g in zip(owners,groups)),
          'coincident':[[a,b,n] for (a,b),n in coincident.items() if n>=2],'tiers':{}}
    for tier in TIERS:
        eligible=set(groups)-set(m['tierNodes']['ultraOnly'])
        if tier=='mobile': eligible-=set(m['tierNodes']['laptopOnly'])
        cast=Cast(verts,faces,owners,groups,eligible)
        objects=[]
        for name,(lo,hi) in sorted(boxes.items()):
            nodes=sorted(eligible & by_name[name])
            if not nodes:continue
            p=midpoint(lo,hi); size=[b-a for a,b in zip(lo,hi)]
            r={'name':name,'nodes':nodes,'at':rounded(p),'size':rounded(size),'zone':check.zone_of(m,p)}
            if (PROPS.search(name) or OPENING.search(name)) and not name.startswith('STATIC_'):
                support=floor_probes(name,parts[name],lo,hi,cast)
                if support:
                    r['baseRange']=[min(support),max(support)]
            if OPENING.search(name) or WALL.search(name):
                axes=[DOWN,UP,(1,0,0),(-1,0,0),(0,0,1),(0,0,-1)]
                contacts=[]
                for d in axes:
                    origin=[p[k]+d[k]*(size[k]/2-.001) for k in range(3)]
                    contacts.append(cast.ray(origin,d,5,name))
                r['joints']=contacts
            if PROPS.search(name):
                pierced=[]
                for axis in (0,1,2):
                    direction=[0,0,0];direction[axis]=1
                    start=p.copy();start[axis]=lo[axis]+.001
                    h=cast.ray(start,direction,max(.001,size[axis]-.002),name,
                               lambda other,n:bool(WALL.search(other)))
                    if h:pierced.append(h)
                if pierced:r['shellCrossings']=pierced
            objects.append(r)
        supports={}
        for s in m['nav']['supports']:
            x,z=midpoint(s['minXZ'],s['maxXZ'])
            hit=cast.ray((x,s['y']+.045,z),DOWN,40)
            supports[s['id']]={'at':rounded((x,s['y'],z)),'top':hit}
        flights={}
        for s in m['nav']['supports']:
            f=re.fullmatch(r'(.+)_tread_(\d+)',s['id'])
            if f:flights.setdefault(f[1],[]).append((int(f[2]),s))
        stairs=[]
        for flight,rows in flights.items():
            rows.sort();ids=[s['id'] for _,s in rows]
            heights=[supports[i]['top'][2][1] if supports[i]['top'] else None for i in ids]
            joins=[]
            for i in [ids[0],ids[-1]]:
                for a,b in m['nav']['stepLinks']:
                    j=b if a==i else a if b==i else None
                    if j and j not in ids:
                        pa=next(s for s in m['nav']['supports'] if s['id']==i)
                        pb=next(s for s in m['nav']['supports'] if s['id']==j)
                        # Sample the landing at the shared edge, close to the flight centreline.
                        xy=midpoint(pa['minXZ'],pa['maxXZ'])
                        xy=[max(pb['minXZ'][k]+.005,min(pb['maxXZ'][k]-.005,xy[k])) for k in (0,1)]
                        hk=cast.ray((xy[0],pb['y']+.045,xy[1]),DOWN,40)
                        gap=math.hypot(*(max(0,pa['minXZ'][k]-pb['maxXZ'][k],pb['minXZ'][k]-pa['maxXZ'][k]) for k in (0,1)))
                        joins.append([i,j,round(gap,4),hk])
            rails=[]
            for _,s in rows:
                x,z=midpoint(s['minXZ'],s['maxXZ'])
                # Probe sideways near hand height for a rail, wall or parapet on either side.
                transverse=(1,0,0) if s['maxXZ'][0]-s['minXZ'][0]>s['maxXZ'][1]-s['minXZ'][1] else (0,0,1)
                rails.append([cast.ray((x,s['y']+.87,z),tuple(t*sign for t in transverse),max(3,max(s['maxXZ'][k]-s['minXZ'][k] for k in (0,1)))) for sign in (-1,1)])
            stairs.append({'flight':flight,'treads':ids,'topY':heights,'joins':joins,'rails':rails})
        data['tiers'][tier]={'objects':objects,'supports':supports,'flights':stairs,'triangles':len(cast.owners)}
    with (OUT/(level+'.json.gz')).open('wb') as f:
        f.write(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
    print('audit',level,data['namedTriangles'],len(faces),flush=True)

if __name__ == '__main__':
    for path in sorted((ROOT/'src/levels/data').glob('level_[1-9]*.markers.json')):
        inspect_level(json.loads(path.read_text()))
