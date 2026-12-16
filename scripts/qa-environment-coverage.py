"""Validate the per-pose ledger, decode its sheets and write the zone coverage table."""
import collections
import gzip
import json
import math
import re
from pathlib import Path

from PIL import Image

root = Path('docs/qa/environment')
ledger = root/'ledger'
kinds = ('base', 'walk', 'closure', 'seam')
catalog = Path('src/contracts/zones.ts').read_text()
times = {z:json.loads(ts) for z,ts in re.findall(r'zoneId: "(zone_[^"]+)",[\s\S]*?supportedTimesOfDay: (\[[^\]]+\])', catalog)}
counts = collections.Counter()
levels = {}
used = set()
records = {}
exceptions = []
for f in sorted(Path('src/levels/data').glob('level_[1-9]*.markers.json')):
    m = json.loads(f.read_text())
    model = json.load(gzip.open(root/'measurements'/(m['levelId']+'.json.gz')))
    assert model['level']==m['levelId']
    levels[m['levelId']] = []
    for z in m['zones']:
        zone = z['zoneId']
        levels[m['levelId']].append(zone)
        for tier in ['mobile','laptop']:
            assert (root/'measurements'/f'{zone}-{tier}-sight.json.gz').exists()
            for time in times[zone]:
                eyes, views = set(), set()
                case = {}
                for kind in kinds:
                    deep = kind in ('walk','closure')
                    per,cols,w,h = (240,16,96,54) if deep else (100,10,160,90)
                    prefix = f'{zone}-{tier}-{time}'
                    name = prefix+('' if kind=='base' else '-'+kind)+'.json.gz'
                    j = json.load(gzip.open(ledger/name))
                    assert (j['version'],j['zone'],j['tier'],j['time'])==(2,zone,tier,time)
                    assert kind=='seam' or j['poses']
                    assert len(j['sheets'])==math.ceil(len(j['poses'])/per)
                    for page,rel in enumerate(j['sheets']):
                        assert rel not in used
                        used.add(rel)
                        n = min(per,len(j['poses'])-page*per)
                        with Image.open(root/rel) as im:
                            assert im.format=='WEBP' and im.size==(w*cols,(h+14)*math.ceil(n/cols)), rel
                            im.load()
                    for pose in j['poses']:
                        eye,dr=tuple(pose['eye']),tuple(pose['dir'])
                        assert all(math.isfinite(x) for x in eye+dr)
                        eyes.add(eye)
                        views.add((eye,dr))
                    stalls=[s for s in j['skipped'] if 'capsule stopped' in s]
                    if j['blocked'] or stalls or j['skipped']:
                        exceptions.append({'zone':zone,'tier':tier,'time':time,'pass':kind,'rejected':j['blocked'],'details':j['skipped']})
                    counts[kind]+=len(j['poses'])
                    case[kind]=len(j['poses'])
                    if kind=='base':
                        case['blocked']=j['blocked']
                    case['distance']=case.get('distance',0)+j.get('walkedMetres',0)
                    case['stalls']=case.get('stalls',0)+len(stalls)
                case['eyes']=len(eyes)
                case['views']=len(views)
                records[zone,tier,time]=case
                counts['eyes']+=len(eyes)
                counts['views']+=len(views)
                counts['stalls']+=case['stalls']
                counts['blocked']+=case['blocked']
assert {z for zs in levels.values() for z in zs}==set(times)
assert {p.relative_to(root).as_posix() for p in (root/'captures').glob('zone_*.webp')}==used
(root/'ledger/exceptions.json.gz').write_bytes(gzip.compress(json.dumps(exceptions,separators=(',',':')).encode(),mtime=0))
total=sum(counts[k] for k in kinds)
text = [ '# Environment audit coverage', '',
    f'All {len(times)} contract zones in {len(levels)} exported levels received model measurements and in-game captures on Mobile and Laptop at every listed time. The {len(records)} combinations produced **{total:,} rendered frames** on **{len(used):,} WebP contact sheets**. There were {counts["eyes"]:,} distinct eye positions and {counts["views"]:,} distinct eye/direction pairs when counted separately per condition. Geometry measurements use the same exported mesh across times. The visual passes set and verify the live zone and time.',
    '',
    '| Survey pass | Frames |', '|---|---:|',
    *[f'| {label} | {counts[k]:,} |' for k,label in zip(kinds,['Authored stations, volume samples and outward views','Free-roam boundary and puzzle-device framing','Closing segments of perimeter rings','Paired views across adjacent zones'])],
    '', '## Read the counts', '',
    'Each tier cell gives **distinct eyes / captured frames**. The final two columns give Mobile / Laptop counts in that order. A rejected station failed collision validation at the requested point and all 24 nearby offsets. A restart means the live capsule stopped more than 3.5 cm from the next valid station. Its destination still received a capture after repositioning. Metres walked and the stop distance for each discontinuity are in the corresponding walk and closure ledgers.',
    '', f'There were {counts["blocked"]} rejected station attempts and {counts["stalls"]:,} capsule restarts across all conditions. Repetitions at different tiers or times count separately. The [exception ledger](ledger/exceptions.json.gz) gives the zone, tier, time, pass and available reason for each exception. A zone without a matched cross-boundary view still received its own doorway, corner and perimeter passes.',
    '', '| Level / zone | Time | Mobile eyes / frames | Laptop eyes / frames | Rejected M / L | Restarts M / L |','|---|---|---:|---:|---:|---:|' ]
for level,zones in levels.items():
    for zone in zones:
        for time in times[zone]:
            a,b=[records[zone,t,time] for t in ['mobile','laptop']]
            label=lambda c:f'{c["eyes"]:,} / {sum(c[k] for k in kinds):,}'
            text.append(f'| {zone} | {time} | {label(a)} | {label(b)} | {a["blocked"]} / {b["blocked"]} | {a["stalls"]} / {b["stalls"]} |')
text.extend(['','## Finding a frame','',
    'Unzip the matching [pose ledger](ledger/) for a zone, tier and time. Each file contains its ordered poses and sheet paths. Tile 1 is the first pose, reading left to right. Base and seam sheets hold up to 100 tiles. Walk and closure sheets hold up to 240. Add a pose direction to its eye to obtain the look point for the dev URL. The [findings](findings.md) provide direct links for the reported defects.',
    '', '## Camera coverage and limits','',
    '- Classic nodes, spawn, door approaches, volume corners and mid-edges, engine-shot endpoints, and puzzle inspection destinations received eight compass headings, up and down. Authored camera orientations were also retained. Exact duplicate eye and direction pairs can share a tile. Approach positions come from the closest valid boundary samples. Some Classic and cinematic cameras intentionally occupy space outside the standing capsule.',
    '- The free-roam sweep reconstructs support boundaries and holes at each walk height, erodes them by the player radius and subtracts solid blockers. It follows valid portions in steps of at most 20 cm and captures outward views at intervals of at most 1.5 m, with all ten directions at polygon corners. Ring closure is recorded separately. Disconnected components, collision stops and unreachable markers prevent claiming a single uninterrupted walk.',
    '- The seam pass uses opposing validated stations no more than 1.5 m apart horizontally and within 31 cm in elevation. It samples eight matching headings looking slightly down. Level transfers with no qualifying pair are covered from their individual approach cameras. A transition through a live story gate can present a different door state.',
    '- The [tier comparisons](captures/tier-comparisons/) rank mean absolute RGB differences in the scene pixels at matching Mobile and Laptop eyes and headings. They include four spatially separated examples per zone and time where available. The [comparison ledger](measurements/tier-comparisons.json.gz) records the source tile for each. Differences in shading alone do not establish a missing object.',
    '- Captures use the game renderer in the level dev entry. The audit synchronized reactive props to the requested zone and time on each isolated page. Both tiers rendered at the same 16:9 survey resolution. The Mobile tier was exercised in desktop Chromium. Physical phone display behavior and performance were outside this measurement.',
    '- Puzzle frames show the environment around the planned camera. Stationary aims are recorded when the game rejects a translated push-in. The two registered world-device presentations also use their whole-device and subframe planners. This survey sampled engine-shot endpoints and default story state. It did not replay every intermediate animation frame, inventory state, solved-state variant, or non-engine cutscene.',
    '- Continuous floor areas have infinitely many possible eye positions. Counts describe the sampled routes and cameras. All sheets were decoded and checked against their ledgers. Visual review prioritized authored views, differing tier or seam images, suspicious rays and measured candidates. Every tile did not receive individual human-scale visual review. Small intermittent LOD or depth flicker between sampled views can escape detection.',
    '', '## Reproduce','', 'From the audited checkout, use Blender 5.2, Python with Shapely 2, NumPy and Pillow, and Playwright with Chromium or Chrome. Start Vite on the assigned port in one terminal. Run the following from a second terminal. Set `PYTHON` and `PLAYWRIGHT_MODULE` if those dependencies live outside the checkout. A capture pass resumes from its saved manifests. Use the refresh flag shown here when auditing changed assets.',
    '', '```sh','npx vite --port 5194 --strictPort','```','','```sh',
    'blender -b --python-exit-code 1 -P scripts/qa-environment-measure.py',
    'python3 scripts/qa-environment-coplanar.py',
    'blender -b --python-exit-code 1 -P scripts/qa-environment-dimensions.py',
    'node scripts/qa-environment-capture.mjs --refresh','node scripts/qa-environment-capture.mjs --refresh --walk','node scripts/qa-environment-capture.mjs --refresh --seams','node scripts/qa-environment-capture.mjs --refresh --closures',
    'blender -b --python-exit-code 1 -P scripts/qa-environment-sight.py',
    'python3 scripts/qa-environment-compare.py','python3 scripts/qa-environment-coverage.py',
    'QA_TARGETS=docs/qa/environment/witnesses.json QA_OUTPUT=/tmp/environment-hits.json.gz blender -b --python-exit-code 1 -P scripts/qa-environment-sight.py',
    'node scripts/qa-environment-witness.mjs docs/qa/environment/witnesses.json /tmp/environment-witnesses','```',
    '', 'Close only the server launched on port 5194 when finished.'])
(root/'coverage.md').write_text('\n'.join(text)+'\n')
print(len(records),counts,total,len(used))
