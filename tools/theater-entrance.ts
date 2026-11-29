import * as T from 'three'
import type {Point} from '../src/blockout'
import {FIGHTER_GALLERY} from '../src/theater-entrance'
import type {TheaterSurface} from '../src/theater-finish'
import type {PropEmit} from './theater-props'

/** Low-poly frames reuse the existing timber, velvet, trim and ornament maps. */
export function theaterEntrance(emit:PropEmit){
 function box(name:string,p:Point,s:Point,surface:TheaterSurface,row=0){
  const g=new T.BoxGeometry(...s),uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i)
   uv.setXY(i,surface==='trim'?u*2:u,surface==='trim'?(row+.18+v*.64)/8:v)
  }
  g.translate(...p);emit('Entrance '+name,g,surface,'#ffffff')
 }
 function plane(name:string,p:Point,w:number,h:number,surface:TheaterSurface,region:[number,number,number,number]=[0,0,1,1],rear=false){
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv,[l,t,r,b]=region
  // Both viewers present world +Z as forward. Their handedness conversion
  // mirrors a conventional front-facing glTF plane; compensate inside the tile.
  for(let i=0;i<uv.count;i++)uv.setXY(i,r-uv.getX(i)*(r-l),t+(1-uv.getY(i))*(b-t))
  if(rear)g.rotateY(Math.PI)
  g.translate(...p);emit('Entrance '+name,g,surface,'#ffffff')
 }
 // Open gateway at the rear of the throne platform. No new threshold/collider.
 for(const x of [251.65,260.35]){
  box('walnut portal pier',[x,100,88.5],[.75,8,.85],'timber')
  box('portal brass flute',[x,100,88.02],[.2,7.5,.12],'trim',1)
  box('portal capital',[x,103.9,88.5],[1.15,.38,1.25],'trim',3)
  box('portal foot',[x,96.35,88.5],[1,.7,1.1],'trim',5)
 }
 box('marquee walnut crown',[256,104.5,88.5],[10.2,1.5,1],'timber')
 box('marquee upper braid',[256,105.3,88.5],[10.6,.2,1.2],'trim',6)
 box('marquee lower gold edge',[256,103.7,88.5],[10.6,.18,1.2],'trim',2)
 plane('marquee front',[256,104.5,87.98],9.8,1.25,'gallery-lettering',[0,.5,1,.625],true)
 plane('marquee reverse',[256,104.5,89.02],9.8,1.25,'gallery-lettering',[0,.5,1,.625])
 // A second title sits above the open passage, well above head height.
 box('program velvet header',[256,102.65,88.5],[7.3,.85,.35],'velvet')
 plane('program front',[256,102.65,88.3],7.1,.8,'gallery-lettering',[0,.625,1,.75],true)
 plane('program reverse',[256,102.65,88.7],7.1,.8,'gallery-lettering',[0,.625,1,.75])
 for(let x=251.3;x<=260.71;x+=.58)box('warm marquee jewel',[x,103.7,87.85],[.09,.09,.09],'glow')
 // Original full-resolution portrait maps: no repaint or repacking of faces.
 for(const card of FIGHTER_GALLERY){
  const x=card.x,z=76.45
  box(card.id+' walnut backing',[x,99.35,z],[4.05,5.2,.4],'timber')
  box(card.id+' velvet inset',[x,99.35,z+.22],[3.75,4.9,.06],'velvet')
  for(const side of [-1,1]){
   box(card.id+' tall brass frame',[x+side*1.92,99.35,z+.29],[.16,5.2,.16],'trim',1)
   box(card.id+' gold cap',[x,99.35+side*2.5,z+.29],[4.05,.2,.16],'trim',3)
  }
  plane(card.id+' portrait',[x,99.95,z+.31],3.4,3.4,card.surface,[card.u0,0,card.u1,1])
  const col=card.label%2,row=Math.floor(card.label/2)
  plane(card.id+' name and signature',[x,97.7,z+.32],3.65,.82,'gallery-lettering',[col*.5,row*.125,(col+1)*.5,(row+1)*.125])
  box(card.id+' portrait separator',[x,98.17,z+.34],[3.65,.07,.08],'trim',6)
 }
}
