"""Pixel-exact idle silhouette slabs. No source artwork or poses are modified.
Requires Pillow and numpy. Rebuild: python tools/build-idle-extrusion.py
Front vertices retain image-space UVs for future authored relief/normal maps.
GLB uses STEP mesh replacement, not skeletal or interpolated morph animation.
"""
from pathlib import Path
import hashlib, json, struct, shutil, sys
from collections import Counter
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RELIEF = '--relief' in sys.argv
ASSET = 'tendai-idle-relief' if RELIEF else 'tendai-idle-extruded'
OUT = ROOT / 'assets/models' / ASSET
OUT.mkdir(parents=True, exist_ok=True)
manifest = json.loads((ROOT / 'src/art/tendai.json').read_text())
frames = manifest['animations']['idle']['frames']
assert len({f['sheet'] for f in frames}) == 1
texture_path = ROOT / 'scene/assets/art' / frames[0]['sheet']
atlas = np.array(Image.open(texture_path).convert('RGBA'))
if RELIEF:
    from idle_relief import make_relief
    height_fields=make_relief(atlas,frames,OUT)
blob = bytearray()
g = dict(asset={'version':'2.0','generator':'Decentra Fighter pixel silhouette extrusion'},
         scene=0, scenes=[{'nodes':list(range(len(frames)))}], nodes=[], meshes=[],
         accessors=[], bufferViews=[], buffers=[], animations=[])

def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    offset=len(blob); blob.extend(data)
    obj={'buffer':0,'byteOffset':offset,'byteLength':len(data)}
    if target: obj['target']=target
    g['bufferViews'].append(obj)
    return len(g['bufferViews'])-1

def accessor(data, kind, dtype='<f4', target=None):
    a=np.asarray(data,dtype=dtype)
    obj={'bufferView':view(a.tobytes(),target),'componentType':5126 if dtype=='<f4' else 5125,
         'count':len(a),'type':kind}
    if kind=='VEC3' or kind=='SCALAR':
        obj['min']=np.atleast_1d(a.min(axis=0)).tolist();obj['max']=np.atleast_1d(a.max(axis=0)).tolist()
    g['accessors'].append(obj)
    return len(g['accessors'])-1

g['images']=[{'bufferView':view(texture_path.read_bytes()),'mimeType':'image/png'}]
g['samplers']=[{'magFilter':9728,'minFilter':9728,'wrapS':33071,'wrapT':33071}]
g['textures']=[{'source':0,'sampler':0}]
g['materials']=[
 {'name':'Original sprite front — relief ready','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.9},'emissiveTexture':{'index':0},'emissiveFactor':[.25,.25,.25],'alphaMode':'MASK','alphaCutoff':.25},
 {'name':'Silhouette edge color','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.9}},
 {'name':'Neutral back — no invented rear anatomy','pbrMetallicRoughness':{'baseColorFactor':[.10,.08,.13,1],'metallicFactor':0,'roughnessFactor':1}}
]
if RELIEF:
    # Color atlas is untouched; normal/ORM atlases use linear data sampling.
    g['samplers'].append({'magFilter':9729,'minFilter':9729,'wrapS':33071,'wrapT':33071})
    for filename in ['idle-normal-atlas.png','idle-orm-atlas.png']:
        g['images'].append({'bufferView':view((OUT/'maps'/filename).read_bytes()),'mimeType':'image/png'})
        g['textures'].append({'source':len(g['images'])-1,'sampler':1})
    front=g['materials'][0];front['name']='Tendai shaped face, muscles and cloth'
    front['normalTexture']={'index':1,'scale':1}
    front['occlusionTexture']={'index':2}
    front['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':2}
    front['pbrMetallicRoughness']['roughnessFactor']=1
    front['emissiveFactor']=[.18,.18,.18]
report=[]
for fi,f in enumerate(frames):
    pixels=atlas[f['y']:f['y']+192,f['x']:f['x']+192]
    mask=pixels[:,:,3]>=64
    # One image pixel = one local unit; canonical support anchor is (96,168).
    # Front faces +Z in glTF. Runtime adapter accounts for coordinate handedness.
    depth=4.0
    prim=[]; all_positions=[]; all_faces=[]
    for surface in ['front','back','edge']:
        pos=[];norm=[];uv=[];indices=[];lookup={}
        def vert(x,y,z,n,tex=None):
            u,v=tex if tex is not None else (x,y)
            if RELIEF and surface=='front': z=float(height_fields[fi][y,x])
            p=(float(x-96),float(168-y),float(z))
            key=(p,n,u,v)
            if key not in lookup:
                lookup[key]=len(pos);pos.append(p);norm.append(n);uv.append(((f['x']+u)/1024,(f['y']+v)/1024))
            return lookup[key]
        def quad(points,n,tex=None):
            ids=[vert(*p,n,tex) for p in points]
            indices.extend([ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]])
        for y,x in zip(*np.where(mask)):
            if surface=='front':
                quad([(x,y,0),(x,y+1,0),(x+1,y+1,0),(x+1,y,0)],(0,0,1))
            elif surface=='back':
                quad([(x,y,-depth),(x+1,y,-depth),(x+1,y+1,-depth),(x,y+1,-depth)],(0,0,-1))
            else:
                # Boundary only: adjacent pixel walls are never generated.
                if y==0 or not mask[y-1,x]:quad([(x,y,0),(x+1,y,0),(x+1,y,-depth),(x,y,-depth)],(0,1,0),(x+.5,y+.5))
                if y==191 or not mask[y+1,x]:quad([(x+1,y+1,0),(x,y+1,0),(x,y+1,-depth),(x+1,y+1,-depth)],(0,-1,0),(x+.5,y+.5))
                if x==0 or not mask[y,x-1]:quad([(x,y+1,0),(x,y,0),(x,y,-depth),(x,y+1,-depth)],(-1,0,0),(x+.5,y+.5))
                if x==191 or not mask[y,x+1]:quad([(x+1,y,0),(x+1,y+1,0),(x+1,y+1,-depth),(x+1,y,-depth)],(1,0,0),(x+.5,y+.5))
        # Check outward winding and nonzero area before export.
        p=np.array(pos);tri=np.array(indices).reshape(-1,3)
        cross=np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]])
        assert np.all(np.einsum('ij,ij->i',cross,np.array(norm)[tri[:,0]])>0)
        if RELIEF and surface=='front':
            # Area-weighted smooth normals, then orthonormal UV tangent basis.
            normals=np.zeros_like(p)
            for corner in range(3):np.add.at(normals,tri[:,corner],cross)
            normals/=np.linalg.norm(normals,axis=1,keepdims=True)
            norm=normals.tolist()
            tangents=np.stack([np.ones(len(p)),np.zeros(len(p)),-normals[:,0]/normals[:,2]],axis=1)
            tangents/=np.linalg.norm(tangents,axis=1,keepdims=True)
            tangents=np.column_stack([tangents,-np.ones(len(p))])
            assert np.allclose(np.sum(normals*tangents[:,:3],axis=1),0,atol=1e-6)
        base=len(all_positions);all_positions.extend(pos);all_faces.extend((tri+base).tolist())
        prim.append({'attributes':{'POSITION':accessor(pos,'VEC3',target=34962),'NORMAL':accessor(norm,'VEC3',target=34962),'TEXCOORD_0':accessor(uv,'VEC2',target=34962)},'indices':accessor(indices,'SCALAR','<u4',34963),'material':{'front':0,'edge':1,'back':2}[surface]})
        if RELIEF and surface=='front':prim[-1]['attributes']['TANGENT']=accessor(tangents,'VEC4',target=34962)
    # Weld only for a geometric boundary audit (render seams intentionally split normals/UVs).
    edges=Counter()
    for tri in all_faces:
        points=[all_positions[j] for j in tri]
        for j in range(3): edges[tuple(sorted((points[j],points[(j+1)%3])))]+=1
    assert all(n>=2 for n in edges.values()), 'Open boundary'
    g['meshes'].append({'name':f'Idle_{fi:02d}','primitives':prim})
    g['nodes'].append({'name':f'Idle_frame_{fi:02d}','mesh':fi,'scale':[1,1,1] if fi==0 else [0,0,0]})
    report.append({'frame':fi,'solidPixels':int(mask.sum()),'triangles':len(all_faces),'vertices':len(all_positions),'boundaryEdges':sum(n==1 for n in edges.values()),'nonManifoldEdges':sum(n>2 for n in edges.values()),'durationMs':f['durationMs']})

times=[0.0]
for f in frames: times.append(times[-1]+f['durationMs']/1000)
input_id=accessor(times,'SCALAR')
animation={'name':'Idle_Extruded','samplers':[],'channels':[]}
for i in range(len(frames)):
    scales=[[1,1,1] if k%len(frames)==i else [0,0,0] for k in range(len(times))]
    animation['samplers'].append({'input':input_id,'output':accessor(scales,'VEC3'),'interpolation':'STEP'})
    animation['channels'].append({'sampler':i,'target':{'node':i,'path':'scale'}})
g['animations']=[animation]
while len(blob)%4:blob.append(0)
g['buffers']=[{'byteLength':len(blob)}]
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
data=struct.pack('<III',0x46546c67,2,28+len(j)+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob
path=OUT/(ASSET+'.glb');path.write_bytes(data)
for dest in [ROOT/'scene/assets/models',ROOT/'public/models']:
    dest.mkdir(parents=True,exist_ok=True);shutil.copy2(path,dest/path.name)
audit={'source':'scene/assets/art/'+frames[0]['sheet'],'sourceSha256':hashlib.sha256(texture_path.read_bytes()).hexdigest(),'glbSha256':hashlib.sha256(data).hexdigest(),'bytes':len(data),'thicknessPixels':4,'canonicalHeightPixels':112,'loopSeconds':times[-1],'residentTriangles':sum(f['triangles'] for f in report),'maxVisibleTriangles':max(f['triangles'] for f in report),'frames':report,'limitations':['Pixel silhouette extrusion, not reconstructed anatomy.','Independent frame topology; no interpolated deformation or skeleton.','Pixel corner contacts may be non-manifold; not a manufacturing mesh.','Authored illustrative relief and residual-detail normals; source art contains painted lighting.' if RELIEF else 'Normal/depth maps are not authored yet. Front grid and source UVs are retained.','Rear is a neutral cap, not a character back view.']}
if RELIEF:
    audit['reliefMaxDepthPixels']=max(float(h.max()) for h in height_fields)
    audit['maps']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((OUT/'maps').glob('*.png'))}
(OUT/'audit.json').write_text(json.dumps(audit,indent=2)+'\n')
print(json.dumps({k:audit[k] for k in ['bytes','maxVisibleTriangles','residentTriangles','loopSeconds','glbSha256']}))
