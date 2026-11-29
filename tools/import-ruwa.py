"""Import a bounded, hash-recorded Ruwa foundation; never modify Ruwa."""
from pathlib import Path
import hashlib, json, re, shutil, subprocess, sys
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
UPSTREAM=ROOT.parent/'ruwa-beatemup'
VENDOR=ROOT/'vendor/ruwa'
REPACK='--repack' in sys.argv
if json.loads((ROOT/'provenance.json').read_text()).get('activeArt'):
    raise SystemExit('Adult fighter art is active. Use python tools/pack-adult-tendai.py --install; legacy import would overwrite the adult design and fork profiles.')
SOURCE=VENDOR if REPACK else UPSTREAM
previous=json.loads((ROOT/'provenance.json').read_text()) if REPACK else None
previous_order=list(json.loads((ROOT/'src/art/tendai.json').read_text())['animations']) if REPACK else None
records=list(previous['files']) if REPACK else []
def copy(rel):
    if REPACK:return
    src=UPSTREAM/rel; dst=VENDOR/rel
    dst.parent.mkdir(parents=True,exist_ok=True); shutil.copyfile(src,dst)
    records.append({'path':rel,'sha256':hashlib.sha256(src.read_bytes()).hexdigest()})
for rel in ['src/combat/runtime.ts','src/pilot/sim.ts','src/pilot/special-motion.ts',
 'src/pilot/sprite-timing.ts','src/pilot/throw-grip.ts','src/pilot/input.ts',
 'data/hero-aligned-punch-contacts-v4.json','data/tendai-specials-runtime.json',
 'LICENSE','THIRD_PARTY_NOTICES.md','docs/dev/animation-reference-standard.md',
 'docs/dev/tendai-animation.md','docs/dev/martial-motion-research.md',
 'tests/pilot.test.ts','tests/combat-runtime.test.ts']:
    copy(rel)
# Explicit fork adjustment: full-speed confirmed combos are selectable. Ruwa default stays 30.
if not REPACK:
    p=VENDOR/'src/combat/runtime.ts'; s=p.read_text(encoding='utf-8')
    s=s.replace('export type ComboSlowdown = 20 | 30 | 40','export type ComboSlowdown = 0 | 20 | 30 | 40')
    s=s.replace('percent === 20 || percent === 40 ? percent : 30','percent === 0 || percent === 20 || percent === 40 ? percent : 30')
    p.write_text(s,encoding='utf-8')
    for rel in ['src/combat/runtime.ts','src/pilot/sprite-timing.ts','src/pilot/special-motion.ts']:
        p=VENDOR/rel;p.write_text(p.read_text(encoding='utf-8').replace(" with { type: 'json' }",''),encoding='utf-8')

excluded={'climb','ladder-mount','ladder-dismount','ladder-hold','passage-hop',
          'interact','pickup','carry','work','revive-give'}
selected={}
paths=sorted(list((SOURCE/'assets/concepts').glob('tendai-age17-animation-v*/atlas.json'))+
             list((SOURCE/'assets/concepts').glob('tendai-aligned-punches-v4/atlas.json')),
             key=lambda p:[int(x) if x.isdigit() else x for x in re.split(r'(\d+)',str(p))])
for p in paths:
    if not p.with_name('review.json').exists():continue
    a=json.loads(p.read_text(encoding='utf-8')); review=json.loads(p.with_name('review.json').read_text(encoding='utf-8'))
    for name,clip in a['animations'].items():
        r=review.get('clips',{}).get(name,{})
        if name not in excluded and r.get('contentHash')==clip.get('contentHash') and r.get('verdict')=='pilot-candidate':
            selected[name]={'atlas':a,'clip':clip,'review':r,'folder':p.parent.name}
# Owner rejected v12 standing kicks for identity drift on 2026-11-21.
# Pin the existing plain-shirt Tendai poses rather than selecting by version alone.
overrides={'weak-kick':'tendai-age17-animation-v6','strong-kick':'tendai-age17-animation-v6'}
for name,folder in overrides.items():
    base=SOURCE/'assets/concepts'/folder
    a=json.loads((base/'atlas.json').read_text());r=json.loads((base/'review.json').read_text())['clips'][name]
    clip=a['animations'][name]
    assert r['contentHash']==clip['contentHash'] and r['verdict']=='pilot-candidate'
    selected[name]={'atlas':a,'clip':clip,'review':r,'folder':folder}
if REPACK:
    assert set(previous_order)==set(selected),'Repack must preserve the existing clip set'
    selected={name:selected[name] for name in previous_order}
for folder in sorted({row['folder'] for row in selected.values()}):
    for name in ['atlas.png','atlas.json','review.json']:
        copy(f'assets/concepts/{folder}/{name}')

def pack(profile, cell):
    # Exact cells for the scene; uniform nearest sampling for portable art.
    out=ROOT/'public/art'/profile; out.mkdir(parents=True,exist_ok=True)
    per=1024//cell; images=[]; result={'character':'tendai','origin':{'x':96,'y':168},'animations':{},'sources':{},'review':{'clips':{}}}
    index=0; audit=[]
    for name,row in selected.items():
        clip=json.loads(json.dumps(row['clip'])); sheet=Image.open(VENDOR/f'assets/concepts/{row["folder"]}/atlas.png').convert('RGBA')
        result['sources'][name]={'folder':row['folder'],'origin':row['atlas']['origin']}
        result['review']['clips'][name]=row['review']
        for i,f in enumerate(clip['frames']):
            src=(f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])
            tile=sheet.crop(src); box=tile.getchannel('A').point(lambda a:255 if a>=100 else 0).getbbox()
            assert box and min(src)>=0 and src[2]<=sheet.width and src[3]<=sheet.height,(name,i)
            assert tile.size==(192,192),(name,tile.size)
            atlas=index//(per*per); n=index%(per*per); x=(n%per)*cell; y=(n//per)*cell
            if atlas==len(images): images.append(Image.new('RGBA',(1024,1024)))
            packed=tile if cell==192 else tile.resize((cell,cell),Image.Resampling.NEAREST)
            images[atlas].paste(packed,(x,y))
            f.update(x=x,y=y,w=cell,h=cell,sheet=f'tendai-{atlas}.png')
            offset=row['review'].get('frameOffsets',[{'x':0,'y':0}]*len(clip['frames']))[i]
            audit.append({'clip':name,'frame':i,'source':row['folder'],'alphaBounds':box,'offset':offset,
                          'groundPixel':box[3]-row['atlas']['origin']['y']+offset['y'],
                          'sourcePixelsSha256':hashlib.sha256(tile.tobytes()).hexdigest(),
                          'packedPixelsSha256':hashlib.sha256(packed.tobytes()).hexdigest()})
            index+=1
        result['animations'][name]=clip
    for i,im in enumerate(images): im.save(out/f'tendai-{i}.png',optimize=True)
    for previous in out.glob('tendai-*.png'):
        if int(previous.stem.split('-')[-1])>=len(images): previous.unlink()
    result['pixelScale']=cell/192
    (out/'tendai.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
    if profile=='scene':
        # Importable metadata is shared by browser and DCL; rendering uses the profile's rectangles.
        dest=ROOT/'src/art';dest.mkdir(parents=True,exist_ok=True)
        (dest/'tendai.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
    report={'profile':profile,'clips':len(selected),'frames':index,'atlases':len(images),
        'bytes':sum(p.stat().st_size for p in out.iterdir()),'uniformScale':cell/192,
        'status':'All selected frame rectangles and original origins retained; exact scene pixels verified. Movement and owner art acceptance are separate.',
        'framesAudit':audit}
    (ROOT/f'review/alignment-{profile}.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    return {k:report[k] for k in ['profile','clips','frames','atlases','bytes']}
(ROOT/'review').mkdir(exist_ok=True)
profiles=[pack('scene',192),pack('portable',64)]
for packed in (ROOT/'public/art/scene').glob('tendai-*.png'):
    shutil.copyfile(packed,ROOT/'scene/assets/art'/packed.name)
receipt={'upstream':'AeonSmash/ruwa94','commit':previous['commit'] if REPACK else subprocess.check_output(['git','-C',str(UPSTREAM),'rev-parse','HEAD'],text=True).strip(),
 'files':records,'forkChanges':['Allow zero combo slowdown for full-speed fighter profile; upstream defaults preserved.','Remove JSON import attributes for the pinned SDK bundler; all JSON is bundled locally.'],
 'profiles':profiles,'selectionOverrides':overrides,'selectionReason':'Owner rejected v12 weak/strong kicks for model mismatch; v6 retains the plain-shirt Tendai identity. Final motion acceptance remains pending.',
 'scope':'Only Tendai fighting/movement/reaction clips are active. Four-character release roster is required; other three art packs are not yet imported.'}
(ROOT/'provenance.json').write_text(json.dumps(receipt,indent=2),encoding='utf-8')
print(json.dumps(profiles))
