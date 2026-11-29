"""Authored bas-relief profiles tracked against the eight existing idle sprites.
This is shallow illustrative relief, not inferred complete 3D anatomy.
Pillow/numpy/scipy; never rewrites the original color atlas.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates

# x,y,radius-x,radius-y,peak depth in source pixels. Frame-zero image coordinates.
# Broad forms are authored independently of brightness (a white shirt is not a depth cue).
FORMS=[
 ('hair crown',95,64,12,9,3.4),('head',99,74,8,11,3.7),
 ('near cheek',100,76,4,5,1.1),('nose bridge',104,74,2,4,1.0),
 ('nose tip',106,77,2,2,.75),('brow',102,71,4,1.8,.45),
 ('jaw',100,81,5,3,.65),('mouth crease',104,80,2.8,.8,-.30),
 ('neck',97,85,5,6,2.4),('shirt chest',95,96,10,12,3.5),
 ('near pectoral',91,92,6,6,1.1),('far pectoral',101,92,4,6,.65),
 ('shirt abdomen',93,106,8,9,1.8),('shirt hem',92,113,8,2,.40),
 ('near deltoid',81,87,7,7,4.0),('near biceps',79,94,5,7,3.7),
 ('near forearm',87,97,8,4,4.2),('near knuckles',95,91,4,4,4.6),
 ('far upper arm',108,90,4,7,2.8),('far fist wrap',110,86,4,4,3.5),
 ('hips',94,120,12,9,2.8),('rear thigh',86,128,9,12,3.0),
 ('rear knee',78,140,6,6,2.7),('rear calf',73,149,5,9,2.2),
 ('lead thigh',103,128,8,12,3.1),('lead knee',109,140,6,6,2.8),
 ('lead calf',112,150,5,9,2.1),('rear shoe',72,163,8,4,2.0),
 ('lead shoe',117,163,9,4,2.0),
]

def track(ref, frame, cx,cy):
    """Small, regularized RGB patch match; same algorithm for every frame/loop seam."""
    r=5;cx=int(cx);cy=int(cy)
    template=ref[cy-r:cy+r+1,cx-r:cx+r+1,:3].astype(float)/255
    weight=(ref[cy-r:cy+r+1,cx-r:cx+r+1,3]>=64).astype(float)
    score=[]
    for dy in range(-3,4):
        for dx in range(-3,4):
            patch=frame[cy+dy-r:cy+dy+r+1,cx+dx-r:cx+dx+r+1,:3].astype(float)/255
            cost=np.sum((patch-template)**2*weight[:,:,None])/(weight.sum()*3+1e-8)
            score.append((cost+.0025*(dx*dx+dy*dy),dx,dy))
    # Soft local average avoids a one-pixel discontinuity as a best-match index changes.
    best=min(s[0] for s in score)
    weights=np.array([np.exp(-(s[0]-best)/.004) for s in score])
    offsets=np.array([[s[1],s[2]] for s in score])
    return (weights@offsets/weights.sum()).tolist()

def make_relief(atlas,frames,out):
    maps=out/'maps';maps.mkdir(parents=True,exist_ok=True)
    crops=[atlas[f['y']:f['y']+192,f['x']:f['x']+192] for f in frames]
    normal_atlas=np.zeros_like(atlas[:,:,:3]);normal_atlas[:]=[128,128,255]
    orm_atlas=np.zeros_like(normal_atlas);orm_atlas[:]=[255,230,0]
    depth_atlas=np.zeros(atlas.shape[:2],dtype=np.uint16)
    yy,xx=np.mgrid[0:193,0:193].astype(float)
    py,px=np.mgrid[0:192,0:192].astype(float)
    depths=[];records=[]
    for fi,(rgba,f) in enumerate(zip(crops,frames)):
        mask=rgba[:,:,3]>=64
        h=np.zeros((193,193));track_info=[]
        for name,cx,cy,rx,ry,amp in FORMS:
            dx,dy=(0.,0.) if fi==0 else track(crops[0],rgba,cx,cy)
            # Restrained tracking prevents feature migration from sprite redraw noise.
            dx=float(np.clip(dx,-1.5,1.5));dy=float(np.clip(dy,-1.5,1.5))
            radius=((xx-(cx+dx))/rx)**2+((yy-(cy+dy))/ry)**2
            h+=amp*np.exp(-2*radius)
            track_info.append({'name':name,'offset':[round(dx,4),round(dy,4)]})
        # Vertex interior requires all adjacent pixels. The silhouette stays at z=0.
        padded=np.pad(mask,1)
        inside=padded[:-1,:-1]&padded[1:,:-1]&padded[:-1,1:]&padded[1:,1:]
        edge=distance_transform_edt(inside)
        taper=np.clip(edge/3,0,1);taper=taper*taper*(3-2*taper)
        h=gaussian_filter(h, .8)*taper
        h=np.clip(h,0,8)
        assert np.all(h[~inside]==0)
        depths.append(h)
        Image.fromarray(np.round(h/8*65535).astype(np.uint16)).save(maps/f'idle-{fi:02d}-depth16.png')

        # High-frequency surface detail ONLY; broad mesh relief isn't applied twice.
        rgb=rgba[:,:,:3].astype(float)/255
        lum=rgb@np.array([.2126,.7152,.0722])
        # Extend boundary colors before filtering, avoiding false grooves at alpha edges.
        nearest=distance_transform_edt(~mask,return_distances=False,return_indices=True)
        lum=lum[tuple(nearest)]
        detail=np.clip((gaussian_filter(lum,.7)-gaussian_filter(lum,2))*.55,-.12,.12)
        # Facial creases and cloth seams get restrained normal relief, never silhouette changes.
        detail*=np.clip(distance_transform_edt(mask)/3,0,1)
        dy,dx=np.gradient(detail)
        n=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
        normal=np.round((n*.5+.5)*255).astype(np.uint8)
        skin=(rgb[:,:,0]>rgb[:,:,2]*1.35)&(rgb[:,:,0]>.25)&(py<105)
        shirt=(py>80)&(py<115)&(np.min(rgb,axis=-1)>.42)
        rough=np.full(mask.shape,.91);rough[skin]=.64;rough[shirt]=.86
        rough=gaussian_filter(rough,.65)
        orm=np.stack([np.ones_like(rough),rough,np.zeros_like(rough)],axis=-1)
        orm=np.round(orm*255).astype(np.uint8)
        # Dilation within each 192px cell; islands are never allowed to bleed into neighbors.
        normal=normal[tuple(nearest)];orm=orm[tuple(nearest)]
        Image.fromarray(normal).save(maps/f'idle-{fi:02d}-normal.png')
        Image.fromarray(orm).save(maps/f'idle-{fi:02d}-orm.png')
        sl=np.s_[f['y']:f['y']+192,f['x']:f['x']+192]
        normal_atlas[sl]=normal;orm_atlas[sl]=orm
        center_depth=(h[:-1,:-1]+h[1:,:-1]+h[:-1,1:]+h[1:,1:])/4
        depth_atlas[sl]=np.round(center_depth/8*65535).astype(np.uint16)
        records.append({'frame':fi,'maxDepthPixels':float(h.max()),'meanDepthPixels':float(center_depth[mask].mean()),'tracking':track_info})
    Image.fromarray(normal_atlas).save(maps/'idle-normal-atlas.png')
    Image.fromarray(orm_atlas).save(maps/'idle-orm-atlas.png')
    Image.fromarray(depth_atlas).save(maps/'idle-depth-atlas16.png')
    # Save editable authoring parameters, alongside the human-readable tracked points.
    spec={'depthEncoding':'16-bit linear; 65535 = 8 source pixels; vertex maps are 193x193, atlas is pixel-centered',
          'normalConvention':'glTF tangent space, +Y; residual detail only, broad depth is geometry',
          'ormChannels':{'R':'occlusion (1, no invented AO)','G':'roughness','B':'metallic (0)'},
          'forms':[dict(zip(['name','x','y','radiusX','radiusY','depth'],row)) for row in FORMS],
          'frames':records,'limitations':['Illustrative bas-relief, not recovered side/back anatomy.','Normal microdetail uses restrained local painted contrast; original art contains baked shading.']}
    (out/'relief-authoring.json').write_text(json.dumps(spec,indent=2)+'\n')
    return depths
