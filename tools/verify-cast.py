"""Independent GLB binary audit and runtime-copy parity. No Blender source assumptions."""
from pathlib import Path
import json,struct,hashlib,io
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/models/marionette-cast-v1'
def read_glb(path):
 b=path.read_bytes();assert b[:4]==b'glTF';assert struct.unpack_from('<I',b,8)[0]==len(b);n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);blob=b[28+n:];return j,blob
def array(j,blob,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']];width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];offset=v.get('byteOffset',0)+a.get('byteOffset',0)
 if 'byteStride' in v:return np.ndarray((a['count'],width),dtype=dtype,buffer=blob,offset=offset,strides=(v['byteStride'],np.dtype(dtype).itemsize)).copy()
 return np.frombuffer(blob,dtype=dtype,count=a['count']*width,offset=offset).reshape(-1,width)
records=[]
for folder in sorted(OUT.iterdir()):
 if not folder.is_dir() or folder.name=='textures':continue
 file=folder/(folder.name+'.glb');j,blob=read_glb(file);digest=hashlib.sha256(file.read_bytes()).hexdigest();tris=0;verts=0;degenerate=0
 assert len(j['materials'])==2
 for mat in j['materials']:assert mat.get('alphaMode','OPAQUE')=='OPAQUE'
 for mesh in j['meshes']:
  for p in mesh['primitives']:
   attrs=p['attributes'];pos=array(j,blob,attrs['POSITION']);norm=array(j,blob,attrs['NORMAL']);uv=array(j,blob,attrs['TEXCOORD_0']);weights=array(j,blob,attrs['WEIGHTS_0']);indices=array(j,blob,p['indices']).flatten();tris+=len(indices)//3;verts+=len(pos)
   assert np.isfinite(pos).all() and np.isfinite(norm).all();assert np.max(np.abs(np.linalg.norm(norm,axis=1)-1))<.002
   assert uv.min()>=0 and uv.max()<=1 and 'TEXCOORD_1' not in attrs
   assert np.allclose(weights.sum(axis=1),1,atol=.0001);assert np.count_nonzero(weights>0,axis=1).max()<=4
   faces=pos[indices.reshape(-1,3)];areas=np.linalg.norm(np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0]),axis=1)*.5;degenerate+=int((areas<1e-11).sum())
 assert tris<16000;assert degenerate==0, (folder.name,degenerate)
 dimensions=[]
 for im in j['images']:
  view=j['bufferViews'][im['bufferView']];start=view.get('byteOffset',0);image=Image.open(io.BytesIO(blob[start:start+view['byteLength']]));dimensions.append(image.size);assert image.size==(1024,1024)
 manifest=json.loads((folder/'build-report.json').read_text());expected={c['name']:c for c in manifest['clips']};names={a['name'] for a in j['animations']};assert names==set(expected)
 durations={};loop_errors={}
 for a in j['animations']:
  errors=[];duration=0
  for channel in a['channels']:
   sampler=a['samplers'][channel['sampler']];times=array(j,blob,sampler['input']).flatten();values=array(j,blob,sampler['output']);assert np.isfinite(values).all() and np.all(np.diff(times)>0);duration=max(duration,float(times[-1]))
   node=j['nodes'][channel['target']['node']];path=channel['target']['path']
   if node.get('name')=='Root':assert np.max(np.abs(values-values[0]))<1e-5,'Root motion detected'
   if expected[a['name']]['loop']:
    delta=min(np.max(np.abs(values[-1]-values[0])),np.max(np.abs(values[-1]+values[0]))) if path=='rotation' else np.max(np.abs(values[-1]-values[0]));errors.append(float(delta))
  assert abs(duration-expected[a['name']]['seconds'])<.001
  durations[a['name']]=duration
  if errors:loop_errors[a['name']]=max(errors);assert max(errors)<.0001,(a['name'],max(errors))
 for runtime in [ROOT/'public/models/cast',ROOT/'scene/assets/models/cast']:assert hashlib.sha256((runtime/file.name).read_bytes()).hexdigest()==digest
 record={'id':folder.name,'triangles':tris,'exportedVertices':verts,'degenerateTriangles':degenerate,'bones':len(j['skins'][0]['joints']),'materials':len(j['materials']),'textureDimensions':dimensions,'bytes':file.stat().st_size,'sha256':digest,'animations':durations,'loopEndpointMaxErrors':loop_errors,'checks':'finite geometry, unit normals, 0-1 single UV, normalized <=4 weights, stationary root, all clips/durations, seamless loop endpoints, embedded 1024 maps, identical runtime copies'};records.append(record)
(OUT/'export-validation.json').write_text(json.dumps(records,indent=2)+'\n')
print(json.dumps([{k:r[k] for k in ['id','triangles','bones','bytes']} for r in records],indent=2))
