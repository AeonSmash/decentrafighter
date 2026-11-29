"""Replay existing packers into an isolated cache, retaining source-resolution samples.

This is an asset compiler, not an art generator. The normal-resolution image is
still calculated by each original packer (including its approved alpha masks and
registration). A parallel 2x raster follows crop/paste/resize operations. Only
tiles whose ordinary raster EXACTLY matches installed artwork may be promoted.
All packer writes/copies are redirected; sources and installed assets are read-only.
"""
from pathlib import Path
import sys, runpy, shutil, json, hashlib
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'review/roster-detail-v1/build-cache'
OUT=ROOT/'review/roster-detail-v1/traced'
CACHE.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
native_open=Path.open; native_mkdir=Path.mkdir
image_open=Image.open; image_save=Image.Image.save
resize=Image.Image.resize; crop=Image.Image.crop; paste=Image.Image.paste
copy=Image.Image.copy; convert=Image.Image.convert; transpose=Image.Image.transpose; composite=Image.Image.alpha_composite
new=Image.new; fromarray=Image.fromarray; copy2=shutil.copyfile
shadow={}; written={}; captures={}; variants=[]; lock=False

def inside(p):
    try:return Path(p).resolve().relative_to(ROOT)
    except (ValueError,TypeError):return None
def output(p):
    rel=inside(p)
    if rel is None:raise ValueError('Refuse packer write outside repository: '+str(p))
    target=CACHE/rel
    native_mkdir(target.parent,parents=True,exist_ok=True)
    written[str(Path(p).resolve())]=target
    return target
def input_path(p):
    if isinstance(p,(str,Path)):return written.get(str(Path(p).resolve()),p)
    return p
def path_open(self,mode='r',*a,**kw):
    return native_open(output(self) if any(x in mode for x in 'wax+') else input_path(self),mode,*a,**kw)
def associate(im,hi):
    # Store on the image, avoiding id reuse and a giant image-lifetime cache.
    im._detail=hi
    return im
def hi(im):
    return getattr(im,'_detail',None)
def plain(im):
    global lock
    old=lock;lock=True
    try:return resize(im,(im.width*2,im.height*2),Image.Resampling.LANCZOS)
    finally:lock=old
def guarded(fn,*a,**kw):
    global lock
    old=lock;lock=True
    try:return fn(*a,**kw)
    finally:lock=old
def do_resize(self,size,*a,**kw):
    result=guarded(resize,self,size,*a,**kw)
    if not lock:
        result._detail=guarded(resize,hi(self) or self,(size[0]*2,size[1]*2),Image.Resampling.LANCZOS)
    return result
def do_new(mode,size,color=0):
    result=new(mode,size,color)
    if not lock:result._detail=new(mode,(size[0]*2,size[1]*2),color)
    return result
def do_fromarray(*a,**kw):
    # Arrays contain real source pixels/masks; never attach an unpainted canvas.
    return guarded(fromarray,*a,**kw)
def do_copy(self):
    result=guarded(copy,self)
    if not lock and hi(self) is not None:result._detail=guarded(copy,hi(self))
    return result
def do_convert(self,*a,**kw):
    result=guarded(convert,self,*a,**kw)
    if not lock and hi(self) is not None:result._detail=guarded(convert,hi(self),*a,**kw)
    return result
def do_crop(self,box=None):
    result=guarded(crop,self,box)
    if not lock and hi(self) is not None:result._detail=guarded(crop,hi(self),None if box is None else tuple(round(v*2) for v in box))
    return result
def do_transpose(self,method):
    result=guarded(transpose,self,method)
    if not lock and hi(self) is not None:result._detail=guarded(transpose,hi(self),method)
    return result
def do_paste(self,im,box=None,mask=None):
    guarded(paste,self,im,box,mask)
    if not lock and hi(self) is not None:
        target=tuple(round(v*2) for v in box) if box else box
        sample=(hi(im) or plain(im)) if isinstance(im,Image.Image) else im
        m=(hi(mask) or plain(mask)) if isinstance(mask,Image.Image) else mask
        guarded(paste,hi(self),sample,target,m)
def do_composite(self,im,dest=(0,0),source=(0,0)):
    guarded(composite,self,im,dest,source)
    if not lock and hi(self) is not None:
        guarded(composite,hi(self),hi(im) or plain(im),tuple(v*2 for v in dest),tuple(v*2 for v in source))
def do_save(self,fp,*a,**kw):
    dest=output(fp);guarded(image_save,self,dest,*a,**kw)
    if hi(self) is not None and self.mode=='RGBA' and self.width in (1024,512):
        rel=inside(fp).as_posix();base=hashlib.sha256((rel+':'+str(len(variants))).encode()).hexdigest()[:16]
        guarded(image_save,hi(self),OUT/(base+'.png'),optimize=True)
        guarded(image_save,self,OUT/(base+'-low.png'),optimize=True)
        captures[rel]={'low':str((OUT/(base+'-low.png')).relative_to(ROOT)).replace('\\','/'),'high':str((OUT/(base+'.png')).relative_to(ROOT)).replace('\\','/')}
        variants.append({'path':rel,**captures[rel]})
def do_open(fp,*a,**kw):
    result=image_open(input_path(fp),*a,**kw)
    rel=inside(fp)
    record=captures.get(rel.as_posix()) if rel is not None else None
    if record:result._detail=image_open(ROOT/record['high'])
    elif rel is not None and ('baseline' in rel.as_posix() or 'packed' in rel.parts) and result.width<=1024:result._detail=plain(result)
    return result
def do_copy2(src,dst,*a,**kw):
    if Path(dst).is_dir():dst=Path(dst)/Path(src).name
    result=copy2(input_path(src),output(dst),*a,**kw)
    rel=inside(src);record=captures.get(rel.as_posix()) if rel is not None else None
    if record:captures[inside(dst).as_posix()]={**record}
    else:captures.pop(inside(dst).as_posix(),None)
    return result

Path.open=path_open;Image.open=do_open;Image.new=do_new;Image.fromarray=do_fromarray
Image.Image.save=do_save;Image.Image.resize=do_resize;Image.Image.crop=do_crop
Image.Image.paste=do_paste;Image.Image.copy=do_copy;Image.Image.convert=do_convert;Image.Image.transpose=do_transpose;Image.Image.alpha_composite=do_composite
shutil.copy2=do_copy2;shutil.copyfile=do_copy2
scripts=sys.argv[1:]
errors=[]
if '--append' in scripts:
    scripts.remove('--append')
    with native_open(OUT/'captures.json',encoding='utf-8') as f:previous=json.load(f)
    captures.update(previous['captures']);variants.extend(previous.get('variants',[]))
for script in scripts:
    print('TRACE',script,flush=True)
    sys.argv=[script,'--install']
    try:runpy.run_path(str(ROOT/'tools'/script),run_name='__main__')
    except (Exception,SystemExit) as e:
        errors.append({'script':script,'error':str(e)});print('TRACE ERROR',errors[-1],flush=True)
with native_open(OUT/'captures.json','w',encoding='utf-8') as f:json.dump({'captures':captures,'variants':variants,'errors':errors},f,indent=2)
print('Captured',len(captures),'atlas outputs; errors',len(errors),flush=True)
