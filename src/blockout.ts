import {ENTRANCE_VIEWS} from './theater-entrance'
import defaults from './blockout-settings.json'
import {galleries,theaterGeometry,type GalleryView} from './theater'
import {discoveryFixtures} from './theater-discoveries'
export type BlockoutSettings=typeof defaults
export const DEFAULT_BLOCKOUT:BlockoutSettings={...defaults}
export const LIMITS={distance:[100,270],fighterHeight:[24,64],stageWidth:[160,300],stageElevation:[-12,20]} as const
export type Viewpoint='throne'|'spectator'|'overview'|'hall'|keyof typeof ENTRANCE_VIEWS|GalleryView
export type Point=[number,number,number]
export interface Block {name:string;p:Point;s:Point;color:string;solid?:boolean;rotation?:Point;motion?:number;emissive?:number;interaction?:'hatch'|'rig'}
export const PLATFORM_Y=96,THRONE_Z=102,CENTER_X=256
export function sanitizeSettings(raw:Partial<BlockoutSettings>):BlockoutSettings {
 const c={...DEFAULT_BLOCKOUT}
 for(const k of Object.keys(LIMITS) as (keyof BlockoutSettings)[]){const n=raw[k];if(typeof n==='number'&&Number.isFinite(n))c[k]=Math.min(LIMITS[k][1],Math.max(LIMITS[k][0],n))}
 return c
}
export function stagePosition(c:BlockoutSettings):Point{return [CENTER_X,PLATFORM_Y+c.stageElevation,THRONE_Z+c.distance]}
export function cameraPose(c:BlockoutSettings,view:Viewpoint){
 if(view==='entrance'||view==='fighters')return ENTRANCE_VIEWS[view]
 const [x,y,z]=stagePosition(c),target:Point=[x,y+c.fighterHeight*.55,z]
 const gallery=galleries(c).find(g=>g.id===view)
 if(gallery)return {position:[gallery.floor[0],gallery.floor[1]+1.7,gallery.floor[2]+(view==='backstage'?0:gallery.depth/2-1.5)] as Point,target:view==='backstage'?[x-c.stageWidth*.13,y+c.fighterHeight*.45,z] as Point:target}
 if(view==='hall')return {position:[68,115,50] as Point,target:[290,174,342] as Point}
 const position:Point=view==='overview'?[160,200,30]:view==='spectator'?[246,PLATFORM_Y+1.7,98]:[256,PLATFORM_Y+1.35,THRONE_Z]
 return {position,target:view==='overview'?[256,110,(THRONE_Z+z)/2] as Point:target}
}
export function projectedHeight(c:BlockoutSettings,verticalFov=50){return c.fighterHeight/(2*c.distance*Math.tan(verticalFov*Math.PI/360))}
/** One metres-based blockout description, consumed by WebGL and SDK7. */
export function blockoutGeometry(c:BlockoutSettings,passageOpen=false):Block[]{
 const b:Block[]=[],[cx,sy,sz]=stagePosition(c),h=c.fighterHeight,w=c.stageWidth
 const box=(name:string,p:Point,s:Point,color:string,solid=false,rotation?:Point,motion?:number)=>b.push({name,p,s,color,solid,rotation,motion})
 const dark='#242435',stone='#555364',gold='#a38b5b',velvet='#472c47',ivory='#b9b3a3'
 box('Audience platform',[256,95.5,100],[32,1,20],stone,true)
 for(const x of [240.3,271.7])box('Side rail',[x,96.8,100],[.2,1.6,20],gold,true)
 box('Front safety rail',[256,97.05,109.7],[32,.10,.10],gold,true)
 for(let x=241;x<=271;x+=3)box('Front rail post',[x,96.5,109.7],[.10,1,.10],gold,true)
 for(const x of [246.5,265.5])box('Rear safety rail',[x,96.8,90.3],[13,1.6,.2],gold,true)
 box('Throne seat',[256,96.55,101.5],[1.3,.3,1.3],gold,true)
 box('Throne back',[256,97.3,100.95],[1.35,2,.25],velvet,true)
 for(const x of [255.25,256.75])box('Throne arm',[x,96.9,101.5],[.22,.35,1.4],gold,true)
 box('Enter throne',[256,97,102.6],[.6,.25,.3],'#5aa89d',true)
 // Ordinary-height mannequins make the remote giant scale testable.
 function person(name:string,x:number,y:number,z:number,height:number,color:string){
  box(name+' torso',[x,y+height*.60,z],[height*.28,height*.34,height*.16],color)
  box(name+' head',[x,y+height*.91,z],[height*.17,height*.18,height*.16],ivory)
  for(const side of [-1,1]){
   box(name+' leg',[x+side*height*.08,y+height*.23,z],[height*.10,height*.46,height*.13],dark)
   box(name+' arm',[x+side*height*.20,y+height*.57,z],[height*.09,height*.36,height*.10],color)
  }
 }
 for(const [x,z]of [[249,101],[251,99],[261,100],[264,103]])person('1.8 m visitor',x,96,z,1.8,'#667c83')
 box('Distant fighting deck',[cx,sy-2,sz],[w,4,30],stone,true)
 box('Front stage lip',[cx,sy-1,sz-15],[w,2,1],gold)
 // Ten-metre floor ticks give an honest distance reference.
 for(let x=-w/2+10;x<w/2;x+=10)box('10 m stage mark',[cx+x,sy+.03,sz],[.15,.05,29],'#827d72')
 for(const side of [-1,1]){
  const x=cx+side*w*.35
  person('Rigger '+side,x,sy,sz,h*.92,velvet)
  box('Rigger control',[x,sy+h*.35,sz-4],[h*.26,h*.12,h*.12],gold)
  box('Anchor cable',[x,sy+h*1.05,sz+3],[.3,h*1.4,.3],gold)
 }
 const maskZ=sz+21,maskH=h*1.65,maskW=h*1.55
 for(const side of [-1,1]){
  box('Closed mask half',[cx+side*(maskW/4+.2),sy+maskH*.58,maskZ],[maskW/2,maskH,3],ivory)
  box('Mask eye',[cx+side*maskW*.22,sy+maskH*.70,maskZ-1.7],[maskW*.20,maskH*.08,.4],dark,false,[0,0,side*-.15])
  box('Mask cheek',[cx+side*maskW*.27,sy+maskH*.36,maskZ-1.8],[maskW*.22,.65,.4],gold,false,[0,0,side*.3])
 }
 box('Mask mouth',[cx,sy+maskH*.27,maskZ-1.8],[maskW*.24,.8,.4],dark)
 box('Mask overhead track',[cx,sy+maskH*1.13,maskZ],[w*.8,2,3],gold)
 box('Opaque rear curtain',[cx,sy+maskH*.65,sz+30],[w,maskH*1.4,2],velvet)
 // The combat sprite stays hidden until both riggers fall and the mask opens.
 box('Hall floor',[256,1,256],[510,2,510],dark,true)
 box('Hall ceiling',[256,280,256],[510,2,510],dark)
 for(const x of [2,510])box('Hall side',[x,140,256],[3,280,510],dark)
 for(const z of [2,510])box('Hall end',[256,140,z],[510,280,3],dark)
 for(const z of [48,128,208,288,368,448]){
  for(const x of [36,90,422,476]){
   box('Layered column',[x,140,z],[5,276,5],stone)
   for(const y of [42,86,150,206,252])box('Gallery layer',[x,y,z],[26,1.4,66],velvet)
  }
  box('Upper rib',[256,254,z],[440,3,3],gold)
 }
 for(const side of [-1,1])for(let i=0;i<4;i++){
  box('Lower articulated panel',[cx+side*(24+i*27),sy-18-i*9,sz-8],[44,2,20],gold,false,[0,0,side*.16],side*(i+1))
  box('Upper articulated rib',[cx+side*(40+i*27),sy+h*1.9,sz-6],[38,2,4],gold,false,[0,0,-side*.12],side*(i+1))
 }
 box('Stage support',[cx,sy/2,sz],[6,sy,6],gold)
 return b.concat(theaterGeometry(c,passageOpen),discoveryFixtures(c))
}
