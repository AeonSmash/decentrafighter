"""Original articulated scene cast, built in Blender 5. Run with --background --python.
All units metres, Z up, facing -Y. Rigid wooden anatomy and separately rigged hands.
No wearable avatar geometry or animation is copied. Export source and clips together.
"""
import bpy,bmesh,math,json,hashlib,shutil,sys
from pathlib import Path
from mathutils import Vector,Matrix,Quaternion

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/models/marionette-cast-v1'
TEX=OUT/'textures';FPS=60
REG=json.loads((TEX/'material-provenance.json').read_text())['regions']
V=Vector
def mix(a,b,t):return V(a).lerp(V(b),max(0,min(1,t)))
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def bell(t):return math.sin(math.pi*max(0,min(1,t)))

def make_material(kind):
    m=bpy.data.materials.new(kind);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;bs=n.get('Principled BSDF')
    for suffix in ['base-color','normal','orm']:
        im=bpy.data.images.load(str(TEX/f'{kind}-{suffix}.png'),check_existing=True);im.pack()
        if suffix!='base-color':im.colorspace_settings.name='Non-Color'
        node=n.new('ShaderNodeTexImage');node.image=im
        if suffix=='base-color':
            l.new(node.outputs['Color'],bs.inputs['Base Color'])
            # A restrained painted-color fill keeps the costume readable in the
            # unlit nighttime blockout and low graphics settings; PBR remains active.
            l.new(node.outputs['Color'],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.35
        elif suffix=='normal':
            norm=n.new('ShaderNodeNormalMap');l.new(node.outputs['Color'],norm.inputs['Color']);l.new(norm.outputs['Normal'],bs.inputs['Normal'])
        else:
            split=n.new('ShaderNodeSeparateColor');l.new(node.outputs['Color'],split.inputs['Color']);l.new(split.outputs['Green'],bs.inputs['Roughness']);l.new(split.outputs['Blue'],bs.inputs['Metallic'])
    return m

class Character:
 def __init__(self,kind):
    self.kind=kind;self.heavy=kind=='counterweight-rigger';self.boss=kind=='midnight-marionette';self.objects=[];self.bones={};self.clips=[]
    self.width=.49 if self.heavy else .31;self.hip=1.35;self.shoulder=2.28;self.headz=2.72
    self.hand=.26 if self.heavy else .22;self.armA=.50;self.armB=.48;self.legA=.64;self.legB=.64
    self.materials=[make_material('body'),make_material('costume')]
 def finish(self,o,name,tile,bone,bevel=0):
    o.name=name;bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Modeled edge bevel','BEVEL');mod.width=bevel;mod.segments=2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Put all geometry in armature coordinates before binding.
    o.data.transform(o.matrix_world);o.matrix_world=Matrix.Identity(4)
    o.data.materials.clear();o.data.materials.append(self.materials[1 if tile in ['gold','velvet'] else 0])
    o.data.update();uv=o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    low=[min(v.co[i] for v in o.data.vertices) for i in range(3)];high=[max(v.co[i] for v in o.data.vertices) for i in range(3)]
    x0,y0,x1,y1=REG[tile]
    for poly in o.data.polygons:
        axes=[i for i in range(3) if i!=max(range(3),key=lambda j:abs(poly.normal[j]))]
        for li in poly.loop_indices:
            p=o.data.vertices[o.data.loops[li].vertex_index].co;a,b=[(p[i]-low[i])/max(1e-8,high[i]-low[i]) for i in axes]
            uv.data[li].uv=((x0+8+a*(x1-x0-16))/1024,1-(y1-8-b*(y1-y0-16))/1024)
    g=o.vertex_groups.new(name=bone);g.add(list(range(len(o.data.vertices))),1,'REPLACE')
    self.objects.append(o);return o
 def mesh(self,name,verts,faces,tile,bone,bevel=0):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o)
    bm=bmesh.new();bm.from_mesh(data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(data);bm.free()
    return self.finish(o,name,tile,bone,bevel)
 def ell(self,name,p,size,tile,bone,seg=16,rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,radius=1,location=p);o=bpy.context.object;o.scale=size
    for face in o.data.polygons:face.use_smooth=True
    return self.finish(o,name,tile,bone)
 def box(self,name,p,size,tile,bone,bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.scale=size
    return self.finish(o,name,tile,bone,bevel)
 def tube(self,name,points,radii,tile,bone,sides=10):
    pts=list(map(V,points));verts=[];faces=[]
    for k,p in enumerate(pts):
        d=(pts[min(len(pts)-1,k+1)]-pts[max(0,k-1)]).normalized();a=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))).normalized();b=d.cross(a).normalized()
        for j in range(sides):verts.append(p+radii[k]*(a*math.cos(j*math.tau/sides)+b*math.sin(j*math.tau/sides)))
    for k in range(len(pts)-1):
        for j in range(sides):faces.append((k*sides+j,k*sides+(j+1)%sides,(k+1)*sides+(j+1)%sides,(k+1)*sides+j))
    faces.extend([tuple(reversed(range(sides))),tuple((len(pts)-1)*sides+j for j in range(sides))])
    return self.mesh(name,verts,faces,tile,bone)
 def plate(self,name,outline,y,thick,tile,bone):
    n=len(outline);return self.mesh(name,[(x,y,z) for x,z in outline]+[(x,y+thick,z) for x,z in outline],[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],tile,bone,.008)
 def torus(self,name,p,major,minor,tile,bone,axis=(0,0,1)):
    bpy.ops.mesh.primitive_torus_add(major_segments=16,minor_segments=5,location=p,major_radius=major,minor_radius=minor);o=bpy.context.object;o.rotation_euler=V(axis).to_track_quat('Z','Y').to_euler()
    return self.finish(o,name,tile,bone)
 def bone(self,name,a,b,parent):self.bones[name]=(V(a),V(b),parent)
 def build(self):
    w=self.width;hip=self.hip;sh=self.shoulder
    self.bone('Root',(0,0,0),(0,0,.15),None);self.bone('Pelvis',(0,0,hip),(0,0,hip+.2),'Root');self.bone('Chest',(0,0,hip+.2),(0,0,2.38),'Pelvis');self.bone('Head',(0,0,2.42),(0,0,2.95),'Chest');self.bone('Jaw',(0,-.13,2.56),(0,-.15,2.46),'Head')
    # Shaped torso: multiple cross sections, not a scaled primitive box.
    torso=[];faces=[];sections=[(hip+.05,w*.70,.17),(1.65,w*.64,.19),(2.00,w*.90,.24),(2.25,w*1.02,.23),(2.35,w*.72,.18)]
    for z,rx,ry in sections:
        for j in range(16):torso.append((math.cos(j*math.tau/16)*rx,math.sin(j*math.tau/16)*ry,z))
    for k in range(len(sections)-1):
        for j in range(16):faces.append((k*16+j,k*16+(j+1)%16,(k+1)*16+(j+1)%16,(k+1)*16+j))
    faces.extend([tuple(reversed(range(16))),tuple(range(64,80))]);self.mesh('Tailored torso',torso,faces,'wood' if self.heavy else 'velvet','Chest')
    self.ell('Pelvic housing',(0,0,hip),(.25 if self.heavy else .20,.18,.20),'wood','Pelvis')
    self.tube('Neck spindle',[(0,0,2.35),(0,0,2.54)],[.10,.085],'wood','Head')
    self.torus('Neck brass bearing',(0,0,2.42),.098,.017,'gold','Head')
    # Mask is a sculpted volume with a narrower chin and layered facial relief.
    hz=self.headz;hw=.235 if self.heavy else .215
    contour=[(-.28,.84),(-.20,1),(-.06,1),(.10,1),(.24,.94),(.28,.80)] if self.heavy else [(-.30,.35),(-.23,.64),(-.10,.92),(.07,1),(.22,.90),(.29,.65)] if self.boss else [(-.26,.30),(-.19,.60),(-.04,1),(.10,.98),(.22,1.08),(.27,.78)]
    vs=[];fs=[]
    for z,fac in contour:
        for j in range(24):
            a=j*math.tau/24;x=math.cos(a)*hw*fac;y=math.sin(a)*.155
            vs.append((x,y,hz+z))
    for k in range(5):
        for j in range(24):fs.append((k*24+j,k*24+(j+1)%24,(k+1)*24+(j+1)%24,(k+1)*24+j))
    fs.extend([tuple(reversed(range(24))),tuple(range(120,144))]);mask=self.mesh('Porcelain mask shell',vs,fs,'porcelain','Head')
    for side in [-1,1]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=(side*.089,-.16,hz+.052));cut=bpy.context.object;cut.scale=(.072,.073,.057)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=mask.modifiers.new('Carved eye socket','BOOLEAN');mod.operation='DIFFERENCE';mod.object=cut;bpy.context.view_layer.objects.active=mask;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)
    mask.vertex_groups['Head'].add(list(range(len(mask.data.vertices))),1,'REPLACE')
    for side in [-1,1]:
        x=side*.089;z=hz+.052
        self.ell('Recessed eye cavity',(x,-.095,z),(.065,.025,.051),'dark','Head')
        self.ell('Inset amber pupil',(x-side*.008,-.123,z),(.010,.006,.013),'amber','Head',12,6)
        browz=hz+.13
        self.tube('Sculpted brow',[(x-side*.069,-.152,browz+(.025 if self.heavy else -.012)),(x,-.174,browz),(x+side*.063,-.135,browz+(-.04 if self.heavy else .028))],[.018,.024,.012],'porcelain','Head',7)
        self.ell('Modeled cheek',(side*.115,-.138,hz-.075),(.073,.033,.06),'porcelain','Head',12,6)
    self.mesh('Hooked nose',[(0,-.157,hz+.12),(-.035,-.16,hz-.035),(.035,-.16,hz-.035),(0,-.255,hz-.05),(0,-.19,hz-.09)],[(0,1,3),(0,3,2),(1,4,3),(3,4,2),(0,2,1),(1,2,4)],'porcelain','Head')
    # A broad mouth cavity and modeled rim retain comedy / tragedy silhouettes.
    mouth=[]
    for j in range(13):
        x=-.135+j*.27/12;t=x/.135;z=hz-.145+(.072*t*t if not self.heavy else .045*(1-t*t));mouth.append((x,-.165,z))
    top=[(x,z) for x,y,z in mouth];bottom=[(x,z-(.025+.045*(1-(x/.135)**2))) for x,y,z in reversed(mouth)]
    self.plate('Mouth depth',top+bottom,-.173,.012,'dark','Head')
    self.tube('Upper mouth lip',mouth,[.009]*13,'porcelain','Head',6)
    self.tube('Lower jaw lip',[(x,-.176,z) for x,z in reversed(bottom)],[.013]*13,'porcelain','Jaw',6)
    if self.boss:
        for i in range(8):
            x=-.108+i*.216/7;z=hz-.148+.072*(x/.135)**2
            self.box('Individual porcelain tooth',(x,-.185,z-.016),(.021,.019,.032),'porcelain','Jaw',.003)
    # Real thin gold seams and broad lapels. Reserve quiet velvet panels.
    for side in [-1,1]:
        self.tube('Lapel piping',[(side*w*.80,-.20,2.30),(side*w*.50,-.24,2.12),(side*.06,-.20,1.72)],[.014,.015,.012],'gold','Chest',7)
        if not self.heavy:self.plate('Shaped velvet lapel',[(side*w*.86,2.31),(side*w*.45,2.04),(side*.02,1.76),(side*w*.63,2.13)],-.245,.025,'velvet','Chest')
    for z in [1.80,1.97,2.14]:self.ell('Brass button',(0,-.245,z),(.026,.016,.026),'gold','Chest',12,6)
    # Collar silhouette differentiates the boss from the working puppets.
    if self.boss:
        for i in range(12):
            a=i*math.tau/12;self.mesh('Pleated fan collar',[(0,0,2.40),(.12*math.cos(a),.12*math.sin(a),2.47),(.34*math.cos(a+.12),.30*math.sin(a+.12),2.44),(.35*math.cos(a+.30),.30*math.sin(a+.30),2.39)],[(0,1,2),(0,2,3),(0,3,1),(1,3,2)],'velvet','Chest')
    elif not self.heavy:
        for s in [-1,1]:self.plate('Ivory usher collar',[(s*.04,2.40),(s*.18,2.34),(s*.13,2.23)],-.19,.025,'porcelain','Chest')
    for s in [-1,1]:
        suffix='L' if s==1 else 'R';shoulder=V((s*w,0,sh));elbow=shoulder+V((s*.16,0,-math.sqrt(self.armA**2-.16**2)));wrist=elbow+V((s*.08,-.025,-math.sqrt(self.armB**2-.08**2-.025**2)))
        self.bone('UpperArm.'+suffix,shoulder,elbow,'Chest');self.bone('Forearm.'+suffix,elbow,wrist,'UpperArm.'+suffix)
        handend=wrist+V((0,0,-self.hand));self.bone('Hand.'+suffix,wrist,handend,'Forearm.'+suffix)
        thick=.13 if self.heavy else .067
        for name,a,b,r in [('UpperArm',shoulder,elbow,thick),('Forearm',elbow,wrist,thick*1.15)]:
            bn=name+'.'+suffix;self.tube(name+' carved segment',[mix(a,b,.07),mix(a,b,.35),mix(a,b,.85),mix(a,b,.98)],[r*.85,r,r*.78,r*.62],'velvet' if self.boss else 'wood',bn,12)
            self.ell(name+' socket',a,(r*.85,r*.85,r*.85),'gold',bn,12,6)
        self.torus('Wrist cuff',wrist,.10 if self.heavy else .065,.022,'gold','Hand.'+suffix,axis=wrist-elbow)
        self.ell('Wood palm',wrist+V((0,-.008,-self.hand*.36)),(.10 if self.heavy else .075,.046,self.hand*.40),'wood','Hand.'+suffix,12,6)
        for finger in range(5):
            isthumb=finger==0;x=s*(.09 if isthumb else -.060+(finger-1)*.040);a=wrist+V((x,-.009,-self.hand*(.30 if isthumb else .62)));length=(.10 if isthumb else .12-(abs(finger-2.5)*.012))*(1.18 if self.heavy else 1)
            b=a+V((s*.04 if isthumb else 0,-.018,-length));c=b+V((s*.018 if isthumb else 0,-.018,-length*.72))
            n='Finger%d.%s'%(finger,suffix);self.bone(n,a,b,'Hand.'+suffix);self.bone(n+'.tip',b,c,n)
            for bn,p,q in [(n,a,b),(n+'.tip',b,c)]:
                self.tube('Finger wood',[p,q],[.018 if self.heavy else .014,.013 if self.heavy else .011],'wood',bn,7);self.ell('Finger brass knuckle',p,(.020,.020,.020),'gold',bn,8,4)
        hipP=V((s*.17,0,hip));knee=hipP+V((0,0,-self.legA));ankle=knee+V((0,0,-self.legB))
        self.bone('Thigh.'+suffix,hipP,knee,'Pelvis');self.bone('Shin.'+suffix,knee,ankle,'Thigh.'+suffix);self.bone('Foot.'+suffix,ankle,ankle+V((0,-.24,0)),'Shin.'+suffix)
        for n,a,b,r in [('Thigh',hipP,knee,.15 if self.heavy else .09),('Shin',knee,ankle,.12 if self.heavy else .064)]:
            self.tube(n+' carved leg',[mix(a,b,.06),mix(a,b,.28),mix(a,b,.98)],[r*.85,r,r*.54],'wood',n+'.'+suffix,10);self.ell(n+' gold bearing',a,(r*.70,r*.70,r*.70),'gold',n+'.'+suffix,12,6)
        self.ell('Ankle gold bearing',ankle,(.07,.07,.07),'gold','Foot.'+suffix,12,6)
        self.box('Carved shoe',(s*.17,-.09,.085),(.27 if self.heavy else .15,.40 if self.heavy else .34,.15),'wood','Foot.'+suffix,.035)
        self.box('Brass toe cap',(s*.17,-.245,.07),(.26 if self.heavy else .14,.09,.10),'gold','Foot.'+suffix,.018)
        # Independent tail bones, held off the legs; no baked-in hanging skirt blocks.
        tailz=.58 if self.boss else .91;tailx=.38 if self.boss else .28
        self.bone('Tail.'+suffix,(s*.14,.12,1.48),(s*.22,.18,tailz),'Pelvis')
        self.plate('Split coat tail',[(s*.04,1.56),(s*.27,1.56),(s*tailx,tailz+.16),(s*.16,tailz)],.19,.025,'velvet','Tail.'+suffix)
        self.tube('Tail gold edging',[(s*.27,.185,1.55),(s*tailx,.185,tailz+.16),(s*.16,.185,tailz)],[.009]*3,'gold','Tail.'+suffix,6)
        if self.heavy:
            self.torus('Forearm pulley wheel',elbow+V((0,-.16,-.18)),.064,.014,'gold','Forearm.'+suffix,axis=(0,1,0))
            for d in [-1,1]:self.tube('Protected pulley rope',[elbow+V((d*.045,-.16,-.02)),elbow+V((d*.045,-.18,-.19))],[.012,.012],'gold','Forearm.'+suffix,6)
    if self.heavy:
        self.bone('Apron',(0,-.22,1.50),(0,-.22,1.00),'Pelvis')
        self.plate('Work apron bib',[(-.29,2.11),(.29,2.11),(.30,1.47),(-.30,1.47)],-.255,.03,'velvet','Chest')
        self.plate('Split work apron',[(-.29,1.50),(.29,1.50),(.29,1.00),(.03,.96),(0,1.12),(-.03,.96),(-.29,1.00)],-.22,.025,'velvet','Apron')
        self.box('Counterweight',( .36,-.07,1.30),(.18,.16,.24),'gold','Pelvis',.025)
        for s in [-1,1]:self.tube('Apron back strap',[(s*.34,.12,2.30),(-s*.17,.22,1.58)],[.027,.027],'velvet','Chest',6)
    elif not self.boss:
        self.tube('Curtain spool axle',[(-.30,-.08,1.45),(-.42,-.08,1.45)],[.075,.075],'gold','Pelvis',14)
        for x in [-.30,-.42]:self.torus('Spool flange',(x,-.08,1.45),.09,.014,'gold','Pelvis',axis=(1,0,0))
        self.tube('Hanging spool rope',[(-.34,-.12,1.43),(-.36,-.15,1.16),(-.24,-.17,1.10)],[.013]*3,'gold','Pelvis',7)
    self.torus('Upper spine control fitting',(0,.235,2.22),.045,.013,'gold','Chest',axis=(0,1,0))
    if self.boss:
        for i,(bn,p) in enumerate([('Hand.L',self.bones['Hand.L'][0]),('Hand.R',self.bones['Hand.R'][0]),('Chest',V((-.22,.14,2.31))),('Chest',V((.22,.14,2.31))) ]):
            name='Cord%d'%i;end=V((p.x*1.2,.32,3.65));self.bone(name,p,end,'Root');self.tube('Suspension cord %d'%i,[p,end],[.009,.009],'gold',name,6)
    self.rig()
 def rig(self):
    bpy.ops.object.armature_add();self.arm=bpy.context.object;self.arm.name=self.kind+'-rig';bpy.ops.object.mode_set(mode='EDIT');self.arm.data.edit_bones.remove(self.arm.data.edit_bones[0])
    for name,(a,b,parent) in self.bones.items():
        bone=self.arm.data.edit_bones.new(name);bone.head=a;bone.tail=b
        if parent:bone.parent=self.arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in self.objects:
        o.select_set(False)
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0001);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    for o in self.objects:o.select_set(True)
    bpy.context.view_layer.objects.active=self.objects[0];bpy.ops.object.join();self.meshobj=bpy.context.object;self.meshobj.name=self.kind+'-mesh'
    self.meshobj.parent=self.arm;mod=self.meshobj.modifiers.new('Articulated skin','ARMATURE');mod.object=self.arm
    tri=self.meshobj.modifiers.new('Export triangulation','TRIANGULATE');bpy.ops.object.modifier_apply(modifier=tri.name)
    self.arm.show_in_front=True
    for p in self.arm.pose.bones:p.rotation_mode='QUATERNION'
 def ik(self,start,end,l1,l2,pole):
    start=V(start);end=V(end);d=end-start;dist=max(.0001,d.length);u=d/dist;reach=min(dist,l1+l2-.00001);end=start+u*reach
    along=(l1*l1-l2*l2+reach*reach)/(2*reach);height=math.sqrt(max(0,l1*l1-along*along));axis=V(pole);axis=(axis-u*axis.dot(u)).normalized()
    return start+u*along+axis*height,end
 def setbone(self,name,a,b):
    p=self.arm.pose.bones[name];rest=p.bone.matrix_local
    direction=self.bones[name][1]-self.bones[name][0]
    rotation=direction.rotation_difference(V(b)-V(a))@rest.to_quaternion()
    target=Matrix.Translation(V(a))@rotation.to_matrix().to_4x4()
    # Explicit parent matrices avoid stale dependency-graph transforms while baking.
    if p.parent:p.matrix_basis=rest.inverted()@p.parent.bone.matrix_local@self.desired[p.parent.name].inverted()@target
    else:p.matrix_basis=rest.inverted()@target
    self.desired[name]=target
 def pose(self,clip,t,frame,total):
    for p in self.arm.pose.bones:p.matrix_basis=Matrix.Identity(4)
    self.desired={'Root':self.arm.data.bones['Root'].matrix_local.copy()}
    w=self.width;bob=.012*math.sin(t*math.tau);hip=V((0,0,self.hip-.07+bob));lean=0;twist=0
    feet={'L':V((.19,-.28,.07)),'R':V((-.19,.24,.07))};hands={'L':V((.24,-.53,2.10)),'R':V((-.23,-.34,2.23))}
    fist=.65;headtilt=0;down=0;extension=0;collapse=0
    if clip=='Idle':hands={'L':V((w+.16,-.15,1.65)),'R':V((-w-.18,-.12,1.68))};fist=.1;headtilt=.05*math.sin(t*math.tau)
    if clip in ['Walk','Walk_Back']:
        cycle=t*math.tau;hip.z+=.025*math.cos(cycle*2)
        for i,s in enumerate(['L','R']):
            phase=cycle+i*math.pi;feet[s].y=-.02+.34*math.cos(phase)*(1 if clip=='Walk' else -1);feet[s].z+=.12*max(0,math.sin(phase))
    if clip=='Guard_Low':down=.40
    if clip.startswith('Tell_'):
        q=smooth(t)
        if clip=='Tell_Sweep':down=.66*q;hands['L'].z-=.20*q;feet['R'].y=.24-.29*q
        elif clip=='Tell_Lunge':hip.y=.13*q;lean=-.20*q;hands['L']=mix(hands['L'],(.24,.08,1.95),q)
        else:hands['L']=mix(hands['L'],(.24,-.35,2.18),q);twist=-.10*q
    if clip in ['Jab','Sweep','Lunge']:
        startup,active={'Jab':(4,3),'Sweep':(12,5),'Lunge':(11,8)}[clip]
        extension=smooth(frame/startup) if frame<startup else 1 if frame<startup+active else 1-smooth((frame-startup-active)/(total-startup-active))
        if clip=='Jab':
            lean=.24*extension;hip.y=-.12*extension;twist=.12*extension;hands['L']=mix(hands['L'],(.16,-1.50,1.73),extension)
        elif clip=='Lunge':
            lean=.42*extension;hip.y=-.32*extension;feet['L'].y=-.70;feet['R'].y=.30;twist=.22*extension;hands['L']=mix(hands['L'],(.12,-1.72,1.65),extension);fist=.12
        else:
            down=.66;hip.y=-.20*extension;lean=.20;feet['L']=mix((.19,-.30,.31),(.17,-1.65,.43),extension);feet['R']=V((-.19,-.05,.07));hands['R'].y=-.3
    if clip in ['Hit','Block']:
        recoil=bell(t)*(.25 if clip=='Hit' else .09);lean=-recoil;hip.y+=recoil*.25;headtilt=recoil*.5
    if clip in ['Defeat','Get_Up']:
        q=smooth(t if clip=='Defeat' else 1-t);collapse=q;down=.94*q;lean=-.35*q;hands['L']=mix(hands['L'],(.45,-.1,.60),q);hands['R']=mix(hands['R'],(-.44,.1,.63),q);feet['L'].y=-.42;feet['R'].y=.45;headtilt=.3*q
    if clip=='Taunt':
        q=bell(t);hands['L']=mix(hands['L'],(.55,-.15,2.60),q);headtilt=.22*q;fist=.05
    if clip in ['Hammerfist','Weight_Slam','Stomp']:
        q=smooth(t/.5) if t<.5 else 1-smooth((t-.5)/.5)
        if clip=='Stomp':feet['L'].z+=.5*bell(min(1,t/.6));down=.10*bell(t);hands['L'].y-=.10
        else:
            high=V((.25,-.30,2.85));low=V((.25,-1.0,1.25));hand=mix(hands['L'],high,smooth(t/.38)) if t<.38 else mix(high,low,smooth((t-.38)/.18)) if t<.56 else mix(low,hands['L'],smooth((t-.56)/.44))
            hands['L']=hand;lean=.30*bell(t);down=.16*bell(t)
            if clip=='Weight_Slam':hands['R']=V((-hand.x,hand.y,hand.z))
    if self.boss:
        hip.z+=.16+.035*math.sin(t*math.tau);feet['L'].z+=.20;feet['R'].z+=.24
        if clip in ['Idle_Hover','Conduct_Sweep','String_Pull','Stage_Slam','Bow','Control_Break']:
            hands={'L':V((.60,-.22,2.25)),'R':V((-.60,-.22,2.30))};fist=.05
            q=bell(t)
            if clip=='Idle_Hover':hands['L'].z+=.07*math.sin(t*math.tau-.4);hands['R'].z+=.06*math.sin(t*math.tau+.5)
            if clip=='Conduct_Sweep':hands['L']=V((.60-.90*smooth(t),-.4-.25*q,2.3+.30*q));twist=.18*math.sin(t*math.tau)
            if clip=='String_Pull':hands['L'].z+=.55*q;hands['R'].z+=.40*q;fist=.6*q;headtilt=-.15*q
            if clip=='Stage_Slam':
                a=smooth(t/.4) if t<.4 else max(0,1-(t-.4)/.6);hands['L'].z+=.55*a;hands['R'].z+=.55*a;lean=.25*bell(t);down=.15*bell(t)
            if clip=='Bow':lean=.50*q;headtilt=.30*q;hands['L']=mix(hands['L'],(.1,-.4,2),q);hands['R']=mix(hands['R'],(-.7,.3,1.9),q)
            if clip=='Control_Break':lean=.25*math.sin(t*math.tau*3)*bell(t);hands['L'].z+=.5*q;hands['R'].z-=.5*q;headtilt=-.4*q
    hip.z-=down;chest=hip+V((0,-lean,.20));top=hip+V((0,-lean,.99));self.setbone('Pelvis',hip,hip+V((0,0,.2)));self.setbone('Chest',chest,top)
    neck=top+V((0,0,.08));self.setbone('Head',neck,neck+V((headtilt*.12,-headtilt*.2,.53)))
    self.arm.pose.bones['Jaw'].rotation_quaternion=Quaternion((1,0,0),.12*bell(t) if clip in ['Taunt','Control_Break'] else 0)
    contacts={}
    for s,suf in [(1,'L'),(-1,'R')]:
        shoulder=hip+V((s*w,-lean-s*twist,.93));target=hands[suf]-V((0,0,down*.50));elbow,wrist=self.ik(shoulder,target,self.armA,self.armB,(s*.3,.3,-2))
        self.setbone('UpperArm.'+suf,shoulder,elbow);self.setbone('Forearm.'+suf,elbow,wrist)
        direction=V((0,-1,0)) if clip in ['Jab','Lunge','Hammerfist','Weight_Slam'] and suf=='L' else V((s*.15,-.15,-1)).normalized()
        self.setbone('Hand.'+suf,wrist,wrist+direction*self.hand)
        for finger in range(5):
            self.arm.pose.bones['Finger%d.%s'%(finger,suf)].rotation_quaternion=Quaternion((1,0,0),fist*1.6)
            self.arm.pose.bones['Finger%d.%s.tip'%(finger,suf)].rotation_quaternion=Quaternion((1,0,0),fist*1.5)
        hp=hip+V((s*.17,0,0));knee,ankle=self.ik(hp,feet[suf],self.legA,self.legB,(s*.35,-1,1));self.setbone('Thigh.'+suf,hp,knee);self.setbone('Shin.'+suf,knee,ankle);self.setbone('Foot.'+suf,ankle,ankle+V((0,-.24,0)))
        self.arm.pose.bones['Tail.'+suf].rotation_quaternion=Quaternion((1,0,0),-.12*math.sin(t*math.tau-.3)-.16*extension+1.4*collapse)
        contacts[suf]={'wrist':list(wrist),'ankle':list(ankle),'handTip':list(wrist+direction*self.hand)}
    if self.heavy:self.arm.pose.bones['Apron'].rotation_quaternion=Quaternion((1,0,0),1.25*collapse)
    bpy.context.view_layer.update()
    if self.boss:
        for i,bn in enumerate(['Hand.L','Hand.R','Chest','Chest']):
            pb=self.arm.pose.bones[bn];rest=self.bones['Cord%d'%i][0];local=self.arm.data.bones[bn].matrix_local.inverted()@rest;start=pb.matrix@local;end=self.bones['Cord%d'%i][1]
            name='Cord%d'%i;self.setbone(name,start,end);self.arm.pose.bones[name].scale.y=(end-start).length/(self.bones[name][1]-self.bones[name][0]).length
    bpy.context.view_layer.update();return contacts
 def animate(self):
    specs={'Idle':120,'Guard':60,'Guard_Low':60,'Walk':54,'Walk_Back':54,'Tell_Jab':22,'Tell_Sweep':36,'Tell_Lunge':48,'Jab':18,'Sweep':46,'Lunge':48,'Hit':24,'Block':18,'Defeat':72,'Get_Up':60,'Taunt':120}
    if self.heavy:specs.update(Hammerfist=72,Weight_Slam=90,Stomp=72)
    if self.boss:specs.update(Idle_Hover=240,Conduct_Sweep=90,String_Pull=90,Stage_Slam=108,Bow=120,Control_Break=72)
    self.arm.animation_data_create();self.contact_records={}
    for name,total in specs.items():
        action=bpy.data.actions.new(name);self.arm.animation_data.action=action;contacts=[]
        for frame in range(total+1):
            result=self.pose(name,frame/total,frame,total)
            if name in ['Jab','Sweep','Lunge']:contacts.append({'frame':frame,**result['L']})
            for p in self.arm.pose.bones:
                p.keyframe_insert('location',frame=frame);p.keyframe_insert('rotation_quaternion',frame=frame);p.keyframe_insert('scale',frame=frame)
        if contacts:self.contact_records[name]=contacts
        self.arm.animation_data.action=None;track=self.arm.animation_data.nla_tracks.new();track.name=name;strip=track.strips.new(name,0,action);strip.action_frame_start=0;strip.action_frame_end=total;track.mute=True
        self.clips.append({'name':name,'frames':total,'seconds':total/FPS,'loop':name in ['Idle','Guard','Guard_Low','Walk','Walk_Back','Idle_Hover']})
    self.arm.animation_data.action=None;self.pose('Idle',0,0,120)
 def save(self):
    folder=OUT/self.kind;folder.mkdir(exist_ok=True)
    bpy.context.scene.render.fps=FPS;bpy.context.scene.frame_start=0;bpy.context.scene.frame_end=240
    bpy.ops.object.select_all(action='DESELECT');self.arm.select_set(True);self.meshobj.select_set(True);bpy.context.view_layer.objects.active=self.arm
    bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(folder/(self.kind+'.blend')))
    # Export named action clips. NLA tracks are muted to prevent mixed source poses.
    bpy.ops.export_scene.gltf(filepath=str(folder/(self.kind+'.glb')),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_range=False,export_nla_strips=True,export_anim_single_armature=True,export_skins=True,export_yup=True,export_materials='EXPORT',export_image_format='AUTO')
    tris=sum(len(p.vertices)-2 for p in self.meshobj.data.polygons)
    record={'id':self.kind,'triangles':tris,'bones':len(self.bones),'materials':2,'clips':self.clips,'scale':'metres; body approximately 3m; strings extend above','rig':'Original independent scene skeleton; rigid segments one influence; finger joints independent','cleanup':'Merge by Distance 0.0001m per component, normals recalculated, then joined and triangulated. UV and articulated seams retained.','contactSamples':self.contact_records}
    (folder/'build-report.json').write_text(json.dumps(record,indent=2)+'\n')
    for target in [ROOT/'public/models/cast',ROOT/'scene/assets/models/cast']:shutil.copy2(folder/(self.kind+'.glb'),target/(self.kind+'.glb'))
    print('CAST_BUILT',self.kind,tris,'triangles',len(self.bones),'bones',len(self.clips),'clips',flush=True)

if __name__=='__main__':
    selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['curtain-rigger','counterweight-rigger','midnight-marionette']
    for kind in selected:
        bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
        for a in list(bpy.data.actions):bpy.data.actions.remove(a)
        character=Character(kind);character.build();character.animate();character.save()
