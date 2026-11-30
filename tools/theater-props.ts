/** Original modeled stage furniture. All decoration reuses the five theater maps.
 * Coordinates are authored in scene metres; the exporter registers moving pieces
 * to the original block anchors, leaving reveal clocks and collision proxies alone.
 */
import * as T from 'three'
import type {Block,Point} from '../src/blockout'
import type {TheaterSurface} from '../src/theater-finish'

export type PropEmit=(name:string,g:T.BufferGeometry,surface:TheaterSurface,tint:string,anchor?:Block)=>void
export function theaterProps(source:Block[],emit:PropEmit){
 let anchor:Block|undefined
 const gold='#cfa86b',ivory='#f0ddbc',dark='#2c202e',wood='#b7987e',plum='#846079'
 function part(name:string,g:T.BufferGeometry,p:Point,surface:TheaterSurface,tint:string,row=0,rotation:Point=[0,0,0]){
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i)
   uv.setXY(i,surface==='trim'?u*2:u,surface==='trim'?(row+.16+v*.68)/8:v)
  }
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)));g.translate(...p);emit(name,g,surface,tint,anchor)
 }
 function box(name:string,p:Point,s:Point,surface:TheaterSurface,tint:string,row=0,rotation:Point=[0,0,0]){part(name,new T.BoxGeometry(...s),p,surface,tint,row,rotation)}
 function orb(name:string,p:Point,s:Point,surface:TheaterSurface,tint:string,row=0){const g=new T.SphereGeometry(1,10,6);g.scale(...s);part(name,g,p,surface,tint,row)}
 function rod(name:string,a:Point,b:Point,r:number,surface:TheaterSurface,tint:string,row=0,rb=r,openEnded=false){
  const av=new T.Vector3(...a),bv=new T.Vector3(...b),g=new T.CylinderGeometry(rb,r,av.distanceTo(bv),8,1,openEnded)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),bv.clone().sub(av).normalize()))
  part(name,g,av.add(bv).multiplyScalar(.5).toArray() as Point,surface,tint,row)
 }
 function line(name:string,points:Point[],radius:number,surface:TheaterSurface,tint:string,row=0){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  part(name,new T.TubeGeometry(curve,points.length*3,radius,5,false),[0,0,0],surface,tint,row)
 }
 function ring(name:string,p:Point,r:number,tube:number,surface:TheaterSurface,tint:string,row=0){part(name,new T.TorusGeometry(r,tube,5,24),p,surface,tint,row)}

 // Split ivory face: shaped shell, open eye sockets, modeled nose and gilt relief.
 // Each half carries its own features; no eye/mouth is left floating at the seam.
 for(const side of [-1,1]){
  anchor=source.find(b=>b.name==='Closed mask half'&&Math.sign(b.p[0]-256)===side)!
  const cy=anchor.p[1],z=anchor.p[2],sx=(x:number)=>256+side*x
  const shape=new T.Shape();shape.moveTo(0,-48)
  shape.bezierCurveTo(14,-47,30,-28,38,-10);shape.bezierCurveTo(46,7,46,28,35,40)
  shape.bezierCurveTo(25,49,12,49,0,47);shape.lineTo(0,-48)
  const eye=new T.Path();eye.moveTo(10,12);eye.bezierCurveTo(16,18,28,20,35,15);eye.bezierCurveTo(30,7,16,6,10,12);shape.holes.push(eye)
  const shell=new T.ExtrudeGeometry(shape,{depth:4,bevelEnabled:true,bevelSize:1.6,bevelThickness:1.5,bevelSegments:2,curveSegments:10,steps:1})
  // Sculpt the shell in depth, preserving a narrow straight central join.
  const pos=shell.attributes.position
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);pos.setXYZ(i,side*x,y,pos.getZ(i)-5*Math.sin(Math.max(0,x)/46*Math.PI*.85)*(1-.35*Math.abs(y)/49))}
  // Reflection reverses winding. Keep both halves' exterior normals correct.
  if(side<0){for(const attribute of Object.values(shell.attributes))for(let i=0;i<attribute.count;i+=3)for(let j=0;j<attribute.itemSize;j++){const a=attribute.array[(i+1)*attribute.itemSize+j];attribute.array[(i+1)*attribute.itemSize+j]=attribute.array[(i+2)*attribute.itemSize+j];attribute.array[(i+2)*attribute.itemSize+j]=a}}
  for(let i=0;i<pos.count;i++)shell.attributes.uv.setXY(i,Math.abs(pos.getX(i))/46,(pos.getY(i)+50)/100)
  // Analytic cap normals describe the sculpted surface without adding triangles.
  // Keep the bevel's computed normals so the rim still catches a distinct highlight.
  const originalNormals=shell.attributes.normal.array.slice()
  shell.computeVertexNormals()
  for(let i=0;i<pos.count;i++)if(Math.abs(originalNormals[i*3+2])>.999){
   const x=pos.getX(i),y=pos.getY(i),k=Math.PI*.85/46,nz=originalNormals[i*3+2]
   const dx=-5*k*Math.cos(Math.abs(x)*k)*Math.sign(x)*(1-.35*Math.abs(y)/49),dy=5*Math.sin(Math.abs(x)*k)*.35*Math.sign(y)/49
   const n=new T.Vector3(-dx*nz,-dy*nz,nz).normalize();shell.attributes.normal.setXYZ(i,n.x,n.y,n.z)
  }
  part('Sculpted ivory mask shell',shell,[256,cy,z],'ivory',ivory)
  // Dark sockets sit behind actual holes, giving a readable deep-set expression.
  orb('Recessed mask socket',[sx(23),cy+13,z+1],[13,7,1.3],'dark',dark)
  line('Gilt raised brow',[[sx(9),cy+20,z-4],[sx(21),cy+24,z-6],[sx(34),cy+22,z-5]],1.2,'trim',gold)
  line('Lower eyelid',[[sx(11),cy+9,z-4],[sx(22),cy+6,z-6],[sx(33),cy+10,z-5]],.55,'trim',gold)
  line('Swept cheek relief',[[sx(35),cy+1,z-5],[sx(28),cy-14,z-7],[sx(16),cy-28,z-5]],.8,'trim',gold)
  line('Outer filigree edge',[[sx(2),cy-47,z-1],[sx(23),cy-32,z-3],[sx(38),cy-5,z-4],[sx(41),cy+23,z-3],[sx(27),cy+42,z-2],[sx(1),cy+47,z-1]],.65,'trim',gold)
  line('Mask divided smile',[[sx(.4),cy-28,z-3],[sx(9),cy-27,z-4],[sx(18),cy-22,z-5]],.9,'dark',dark)
  // Narrow half nose, a closed wedge rather than a painted triangle.
  const nose=new T.BufferGeometry(),verts=[0,22,0,0,-12,-12,side*5,-10,-6,0,22,0,side*5,-10,-6,side*3,16,-2,0,-12,-12,0,-15,0,side*5,-10,-6,side*5,-10,-6,0,-15,0,side*3,16,-2,0,-15,0,0,22,0,side*3,16,-2]
  if(side<0)for(let i=0;i<verts.length;i+=9)for(let j=0;j<3;j++)[verts[i+3+j],verts[i+6+j]]=[verts[i+6+j],verts[i+3+j]]
  nose.setAttribute('position',new T.Float32BufferAttribute(verts,3));nose.setAttribute('uv',new T.Float32BufferAttribute(verts.flatMap((_,i)=>i%3===0?[.5,.5]:[]),2));nose.computeVertexNormals();part('Mask nose',nose,[256,cy,z-2],'ivory',ivory)
  // Carriages and curved suspension remain attached as the face splits.
  for(const x of [19,31])rod('Mask hanging rod',[sx(x),cy+39,z+3],[sx(x),197,z+3],.6,'trim',gold,2)
  ring('Mask track carriage',[sx(26),197,302],2.5,.65,'trim',gold)
 }

 // Articulated wooden-and-bronze station effigies, not live combat actors.
 for(const side of [-1,1]){
  anchor=source.find(b=>b.name===`Rigger ${side} torso`)!
  const x=anchor.p[0],y=86,z=282,p=(dx:number,dy:number,dz=0):Point=>[x+dx,y+dy,z+dz]
  orb('Rigger barrel chest',p(0,33),[8,11,4.8],'timber',wood)
  orb('Rigger waist hinge',p(0,21),[4.2,3.6,4],'trim',gold,5)
  box('Rigger hip yoke',p(0,18.8),[13,4,7],'trim',gold,5)
  rod('Rigger collar',p(-8,42),p(8,42),1.8,'trim',gold)
  rod('Rigger neck',p(0,42),p(0,46),1.9,'trim',gold,1)
  orb('Rigger porcelain face',p(0,49,-.8),[5.4,6.8,3.5],'ivory',ivory)
  for(const s of [-1,1]){
   orb('Rigger eye hollow',p(s*2.1,50,-4.05),[1.2,.65,.35],'dark',dark)
   rod('Rigger eyebrow',p(s*.9,52,-4.1),p(s*3.7,52.8,-3.4),.32,'trim',gold)
   // Bent articulated legs, visible spherical joints and planted metal shoes.
   const hip=p(s*4.6,20),knee=p(s*6.4,11,-1.3),ankle=p(s*7,2,-.3)
   rod('Rigger upper leg',hip,knee,2.4,'timber',wood,0,2.8);rod('Rigger shin',knee,ankle,1.7,'trim',gold,1,2.2)
   orb('Rigger knee pivot',knee,[2.7,2.7,2.7],'trim',gold,5);orb('Rigger foot',p(s*7,1.5,-2.1),[3.2,1.5,4.8],'trim',gold,5)
   const shoulder=p(s*8,39),elbow=p(s*12,30,-2),hand=p(s*6.5,27,-6)
   rod('Rigger upper arm',shoulder,elbow,2,'timber',wood,0,2.6);rod('Rigger forearm',elbow,hand,1.5,'trim',gold,1,1.9)
   for(const joint of [shoulder,elbow,hand])orb('Rigger ball joint',joint,[2,2,2],'trim',gold,5)
   rod('Rigger suspension cord',p(s*8,41,2),p(s*14,73,3),.16,'trim',gold,2)
  }
  line('Rigger mouth', [p(-1.8,46.7,-3.8),p(0,46.1,-4.2),p(1.8,46.7,-3.8)],.35,'dark',dark)
  // Rigging drum held below the hands, spokes and teeth visible from the throne.
  ring('Rigger winch rim',p(0,25,-6.5),6,.7,'trim',gold,5)
  // End caps are entirely buried in the hub/rim. Remove only those hidden faces
  // to reserve geometry for the throne controls without changing its silhouette.
  for(let i=0;i<8;i++){const a=i*Math.PI/4;rod('Rigger winch spoke',p(0,25,-6.5),p(Math.cos(a)*6,25+Math.sin(a)*6,-6.5),.35,'trim',gold,0,.35,true)}
  orb('Rigger drum hub',p(0,25,-6.7),[1.4,1.4,1.4],'trim',gold,5)
 }
 anchor=undefined

 // Throne sits behind the seated camera. Rounded frame, rolled arms, tufted seat.
 const back=new T.Shape();back.moveTo(-.66,-.83);back.lineTo(.66,-.83);back.lineTo(.66,.8);back.quadraticCurveTo(.6,1.24,0,1.5);back.quadraticCurveTo(-.6,1.24,-.66,.8);back.closePath()
 const backGeometry=new T.ExtrudeGeometry(back,{depth:.16,bevelEnabled:true,bevelSize:.07,bevelThickness:.06,bevelSegments:2,curveSegments:10})
 part('Throne velvet upholstery',backGeometry,[256,97.3,100.79],'velvet',plum)
 line('Throne carved crown',[[255.27,96.47,100.9],[255.27,98.1,100.9],[255.5,98.62,100.9],[256,98.94,100.9],[256.5,98.62,100.9],[256.73,98.1,100.9],[256.73,96.47,100.9]],.085,'trim',gold,3)
 for(const s of [-1,1]){
  rod('Throne fluted front leg',[256+s*.58,96,102],[256+s*.58,96.52,102],.075,'trim',gold,1)
  rod('Throne fluted rear leg',[256+s*.58,96,101],[256+s*.58,96.52,101],.075,'trim',gold,1)
  line('Throne scroll arm',[[256+s*.75,96.55,101],[256+s*.75,97.12,101.05],[256+s*.75,97.1,102],[256+s*.75,97,102.18],[256+s*.75,96.9,102.06]],.075,'trim',gold,3)
  orb('Throne arm scroll cap',[256+s*.75,97,102.17],[.13,.13,.13],'trim',gold)
 }
 orb('Throne velvet seat',[256,96.64,101.5],[.65,.16,.63],'velvet',plum)
 for(const y of [96.9,97.3,97.7,98.1])for(const x of [255.75,256.25])orb('Throne upholstery button',[x,y,101.02],[.03,.03,.025],'trim',gold)
 orb('Throne crown jewel',[256,98.89,100.85],[.11,.17,.08],'trim',ivory,6)

 // Original six-button arcade deck. Keep the existing interaction/collision
 // anchor; only replace its plain visible box. Left stick, two rows of three.
 anchor=source.find(b=>b.name==='Enter throne')!
 const [cx,cy,cz]=anchor.p
 box('Arcade deck gilt case',[cx,cy-.035,cz],[.68,.1,.4],'trim',gold,3)
 box('Arcade deck black top',[cx,cy+.02,cz],[.65,.02,.37],'dark',dark)
 // Seated player looks toward +Z, so their left is +X.
 rod('Arcade joystick shaft',[cx+.21,cy+.03,cz],[cx+.21,cy+.17,cz],.014,'trim',gold)
 part('Arcade joystick red ball',new T.SphereGeometry(.052,8,5),[cx+.21,cy+.2,cz],'arcade-red','#e63c53')
 for(const side of [-1,1])rod('Arcade arm support',[cx+side*.75,96.9,102.06],[cx+side*.32,cy-.05,cz-.1],.025,'trim',gold,1,.025,true)
 for(let row=0;row<2;row++)for(let col=0;col<3;col++){
  const surface:TheaterSurface=col===0?'arcade-red':col===1?'arcade-blue':'arcade-yellow'
  part(`Arcade ${row===0?'punch':'kick'} button ${col+1}`,new T.CylinderGeometry(.034,.037,.025,8),[cx-.02-col*.1,cy+.043,cz+.075-row*.15],surface,col===0?'#e63c53':col===1?'#408be9':'#f4c83f')
 }
 anchor=undefined

 // Fixed overhead pulleys and tracery stay behind the moving mask envelope.
 for(const x of [164,204,308,348]){
  ring('Overhead bronze pulley',[x,198,304],3.4,.6,'trim',gold,5)
  rod('Pulley suspension',[x,199,306],[x,214,314],.55,'trim',gold,2)
  for(const a of [0,Math.PI/3,2*Math.PI/3])rod('Pulley spoke',[x-Math.cos(a)*3,198-Math.sin(a)*3,304],[x+Math.cos(a)*3,198+Math.sin(a)*3,304],.22,'trim',gold)
 }
}
