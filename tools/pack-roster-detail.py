"""Pack source-sampled 2x sprites; require exact installed-pose identity first."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,hashlib,math,shutil
R=Path(__file__).resolve().parents[1];D=R/'review/roster-detail-v1'
O=R/'public/art/roster-detail-v1';N=R/'scene/assets/art/roster-detail-v1'
O.mkdir(parents=True,exist_ok=True);N.mkdir(parents=True,exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
sha=lambda im:hashlib.sha256(im.tobytes()).hexdigest()
capture=read(D/'traced/captures.json')['captures'];variants=read(D/'traced/captures.json').get('variants',[]);library=read(R/'review/sprite-polish-v1/library.json')
cache={};tiles={};entries={};rejected=[];old_images={};stats={}
def load(p):
    p=str(p)
    if p not in cache:cache[p]=Image.open(p).convert('RGBA')
    return cache[p]
def bank(path):
    if path.startswith('tendai'):return 'tendai'
    if path.startswith('ember'):return 'dwarf'
    if path.startswith(('ontherise','ganana')):return 'ontherise'
    if path.startswith('empress'):return 'empress'
    if path.startswith('marionette-sprites/'):
        s=path.split('/')[-1]
        return 'counterweight' if s.startswith('counterweight') else 'marionette' if s.startswith('midnight') or s.startswith('marionette') else 'curtain'
    return 'other'
for f in library['cells']:
    path=f['sheet'];x,y,w,h=f['rect'];key=f'{path}|{x}|{y}|{w}|{h}'
    if key in entries or path.startswith('chrono-'):continue
    candidates=[capture[k] for k in ['scene/assets/art/'+path,'public/art/'+path,'public/art/scene/'+path] if k in capture]
    candidates += [v for v in reversed(variants) if v['path'].endswith('/'+path.split('/')[-1])]
    if path.endswith('-grapple-v1.png'):
        alternate=path.split('/')[-1].replace('-grapple-v1.png','-descent-packed.png')
        candidates += [v for v in reversed(variants) if v['path'].endswith('/'+alternate)]
    if not candidates:candidates=[v for k,v in capture.items() if k.endswith('/'+path.split('/')[-1])]
    old=load(R/'scene/assets/art'/path).crop((x,y,x+w,y+h));old_images[key]=old
    found=None
    for c in candidates:
        normal=load(R/c['low']).crop((x,y,x+w,y+h))
        if sha(normal)==sha(old):
            candidate=load(R/c['high']).crop((x*2,y*2,(x+w)*2,(y+h)*2))
            if candidate.getbbox() and candidate.tobytes()!=old.resize((w*2,h*2),Image.Resampling.LANCZOS).tobytes():found=c;break
    if found is None:
        rejected.append({'key':key,'reason':'no exact source-build match'});continue
    high=load(R/found['high']).crop((x*2,y*2,(x+w)*2,(y+h)*2))
    b=high.getbbox()
    if not b:rejected.append({'key':key,'reason':'empty high raster'});continue
    # Four fully transparent texels protect the sprite from neighbouring samples.
    b=(max(0,b[0]-4),max(0,b[1]-4),min(w*2,b[2]+4),min(h*2,b[3]+4))
    tile=high.crop(b);digest=sha(tile);group=bank(path);token=group+':'+digest
    tiles.setdefault(token,tile)
    entries[key]={'token':token,'ox':b[0]/2,'oy':b[1]/2,'oldHash':sha(old)}
    stats[group]=stats.get(group,0)+1

locations={};sheets={};pages=[]
for group in sorted({k.split(':')[0] for k in tiles}):
    local=[]
    for key,tile in sorted(((k,v) for k,v in tiles.items() if k.startswith(group+':')),key=lambda kv:max(kv[1].size)*10000+min(kv[1].size),reverse=True):
        w,h=tile.size;best=None
        assert w<=1024 and h<=1024,(key,tile.size)
        for pi,page in enumerate(local):
            for x,y,rw,rh in page['free']:
                if w<=rw and h<=rh:
                    score=(min(rw-w,rh-h),max(rw-w,rh-h),pi,y,x)
                    if best is None or score<best[0]:best=(score,pi,x,y)
        if best is None:
            local.append({'image':Image.new('RGBA',(1024,1024)),'free':[(0,0,1024,1024)]});best=((0,),len(local)-1,0,0)
        _,pi,x,y=best;page=local[pi];free=[]
        for fx,fy,fw,fh in page['free']:
            if x>=fx+fw or x+w<=fx or y>=fy+fh or y+h<=fy:free.append((fx,fy,fw,fh));continue
            if x>fx:free.append((fx,fy,x-fx,fh))
            if x+w<fx+fw:free.append((x+w,fy,fx+fw-x-w,fh))
            if y>fy:free.append((fx,fy,fw,y-fy))
            if y+h<fy+fh:free.append((fx,y+h,fw,fy+fh-y-h))
        free=list(dict.fromkeys(free));page['free']=[r for i,r in enumerate(free) if not any(i!=j and r[0]>=s[0] and r[1]>=s[1] and r[0]+r[2]<=s[0]+s[2] and r[1]+r[3]<=s[1]+s[3] for j,s in enumerate(free))]
        page['image'].paste(tile,(x,y));name=f'{group}-{pi}.png'
        locations[key]={'path':'roster-detail-v1/'+name,'x':x,'y':y,'w':w,'h':h}
    for pi,page in enumerate(local):
        name=f'{group}-{pi}.png';page['image'].save(O/name,optimize=True);shutil.copy2(O/name,N/name)
        sheets['roster-detail-v1/'+name]={'width':1024,'height':1024};pages.append(name)
expected={}
for f in library['cells']:
    path=f['sheet'];expected.setdefault(path,set()).add(path+'|'+'|'.join(map(str,f['rect'])))
complete=[p for p,keys in expected.items() if keys.issubset(entries)]
manifest={'completePaths':complete,'density':2,'sheets':sheets,'frames':{k:{**locations[v['token']],'ox':v['ox'],'oy':v['oy']} for k,v in entries.items()}}
for p in [R/'src/art/roster-detail.json',O/'manifest.json']:p.write_text(json.dumps(manifest,separators=(',',':'))+'\n',encoding='utf-8')
report={'matchedCells':len(entries),'uniqueTiles':len(tiles),'pages':len(pages),'groups':stats,'pngBytes':sum((O/p).stat().st_size for p in pages),'decodedMiB':len(pages)*4,'rejected':rejected,'sourceBuildErrors':read(D/'traced/captures.json')['errors']}
(D/'packing.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
# Evidence: old nearest sampling and new source detail at the same on-screen size.
board=Image.new('RGB',(1400,7*330),'#292235');draw=ImageDraw.Draw(board)
for row,group in enumerate(['tendai','dwarf','ontherise','empress','curtain','counterweight','marionette']):
    items=[(k,v) for k,v in entries.items() if v['token'].startswith(group+':')]
    for col,(key,e) in enumerate(items[:3]):
        old=old_images[key];b=old.getbbox();old=old.crop(b);old=old.resize((old.width*2,old.height*2),Image.Resampling.NEAREST)
        tile=tiles[e['token']];x=col*460
        board.paste(old,(x,row*330+20),old);board.paste(tile,(x+220,row*330+20),tile)
    draw.text((4,row*330+305),group+' : installed / source-detail',fill='white')
board.save(D/'comparison.png')
print(json.dumps({k:v for k,v in report.items() if k not in ['rejected','sourceBuildErrors']},indent=2));print('Unmatched:',len(rejected))
# Preserve the audited cross-column receiver extraction corrections on rebuild.
import runpy
runpy.run_path(str(R/'tools/pack-enemy-crop-fixes.py'),run_name='__main__')
