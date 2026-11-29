import type {Block,BlockoutSettings,Point} from './blockout'

export type GalleryView='west'|'east'|'upper'|'lower'|'backstage'|'stage'|'loft'|'transit'
export const GALLERY_VIEWS:GalleryView[]=['west','east','upper','lower','backstage','stage','loft','transit']
export interface Gallery {id:GalleryView;label:string;floor:Point;width:number;depth:number}
export interface Walkway {name:string;from:Point;to:Point;width:number;secret?:boolean}
interface FloorArea {name:string;x0:number;x1:number;z0:number;z1:number;height:(x:number,z:number)=>number}
export interface GuardSpan {name:string;from:Point;to:Point}
function floorAreas(c:BlockoutSettings):FloorArea[]{
 const areas:FloorArea[]=galleries(c).map(g=>({name:g.label,x0:g.floor[0]-g.width/2,x1:g.floor[0]+g.width/2,z0:g.floor[2]-g.depth/2,z1:g.floor[2]+g.depth/2,height:()=>g.floor[1]}))
 areas.push({name:'Stage perimeter',x0:256-c.stageWidth/2,x1:256+c.stageWidth/2,z0:87+c.distance,z1:117+c.distance,height:()=>96+c.stageElevation})
 for(const r of theaterWalkways(c)){
  const alongX=Math.abs(r.to[0]-r.from[0])>.01,cap=Math.abs(r.to[1]-r.from[1])<.001?r.width/2:0
  areas.push({name:r.name,x0:Math.min(r.from[0],r.to[0])-(alongX?cap:r.width/2),x1:Math.max(r.from[0],r.to[0])+(alongX?cap:r.width/2),z0:Math.min(r.from[2],r.to[2])-(alongX?r.width/2:cap),z1:Math.max(r.from[2],r.to[2])+(alongX?r.width/2:cap),height:(x,z)=>{
   const t=alongX?(x-r.from[0])/(r.to[0]-r.from[0]):(z-r.from[2])/(r.to[2]-r.from[2])
   return r.from[1]+Math.max(0,Math.min(1,t))*(r.to[1]-r.from[1])
  }})
 }
 return areas
}
/** Rail every exposed edge; cut openings only where another floor actually joins. */
export function theaterGuardSpans(c:BlockoutSettings):GuardSpan[]{
 const areas=floorAreas(c),coverage=areas.concat({name:'Throne balcony',x0:240,x1:272,z0:90,z1:110,height:()=>96}),spans:GuardSpan[]=[]
 for(const a of areas)for(const axis of [0,2] as const)for(const side of [-1,1]){
  const start=axis===0?a.x0:a.z0,end=axis===0?a.x1:a.z1,fixed=axis===0?(side<0?a.z0:a.z1):(side<0?a.x0:a.x1)
  const point=(t:number):Point=>{const x=axis===0?t:fixed,z=axis===0?fixed:t;return [x,a.height(x,z),z]}
  // Subdivide at every floor boundary, rather than leaving arbitrary junction gaps.
  const cuts=[start,end]
  for(const other of coverage)for(const n of axis===0?[other.x0,other.x1]:[other.z0,other.z1])if(n>start&&n<end)cuts.push(n)
  cuts.sort((x,y)=>x-y)
  let continuous:GuardSpan|undefined
  for(let i=1;i<cuts.length;i++){
   if(cuts[i]-cuts[i-1]<.001)continue
   const mid=point((cuts[i]+cuts[i-1])/2),outside=[...mid];outside[axis===0?2:0]+=side*.04
   const joined=coverage.some(other=>other!==a&&outside[0]>=other.x0-.001&&outside[0]<=other.x1+.001&&outside[2]>=other.z0-.001&&outside[2]<=other.z1+.001&&Math.abs(other.height(outside[0],outside[2])-mid[1])<1.5)
   if(joined)continuous=undefined
   else if(continuous)continuous.to=point(cuts[i])
   else {continuous={name:a.name,from:point(cuts[i-1]),to:point(cuts[i])};spans.push(continuous)}
  }
 }
 return spans
}
function theaterRails(c:BlockoutSettings):Block[]{
 const blocks:Block[]=[],posts=new Set<string>()
 for(const s of theaterGuardSpans(c)){
  const dx=s.to[0]-s.from[0],dy=s.to[1]-s.from[1],dz=s.to[2]-s.from[2],alongX=Math.abs(dx)>.001,length=Math.hypot(dx,dy,dz)
  const rotation:Point=alongX?[0,0,Math.atan2(dy,dx)]:[-Math.atan2(dy,dz),0,0]
  for(const height of [1.1,.55])blocks.push({name:s.name+' safety rail',p:[(s.from[0]+s.to[0])/2,(s.from[1]+s.to[1])/2+height,(s.from[2]+s.to[2])/2],s:alongX?[length,.12,.12]:[.12,.12,length],color:'#ad8752',solid:true,rotation})
  const count=Math.ceil(length/4)
  for(let i=0;i<=count;i++){
   const t=i/count,p:Point=[s.from[0]+dx*t,s.from[1]+dy*t+.55,s.from[2]+dz*t],key=p.map(n=>n.toFixed(3)).join(',')
   // Continuous upper/lower rails carry collision; decorative posts need no duplicate bodies.
   if(!posts.has(key)){posts.add(key);blocks.push({name:s.name+' safety post',p,s:[.12,1.1,.12],color:'#ad8752'})}
  }
 }
 return blocks
}
export function galleries(c:BlockoutSettings):Gallery[]{
 const z=102+c.distance,y=96+c.stageElevation
 return [
  {id:'west',label:'West opera box',floor:[190,96,102+c.distance*.5],width:22,depth:18},
  {id:'east',label:'East opera box',floor:[322,96,102+c.distance*.5],width:22,depth:18},
  {id:'upper',label:'Upper gallery',floor:[370,126,180],width:26,depth:20},
  {id:'lower',label:'Lower lantern gallery',floor:[142,70,180],width:24,depth:20},
  {id:'backstage',label:'Front-stage promenade',floor:[256,y-8,z-45],width:c.stageWidth,depth:8},
  {id:'stage',label:'Stage-wing lookout',floor:[266+c.stageWidth/2,y,z],width:10,depth:10},
  {id:'loft',label:'Fly gallery',floor:[398,150,240],width:12,depth:16},
  {id:'transit',label:'Throne gondola landing',floor:[282,96,80],width:10,depth:10}
 ]
}
/** Continuous floor paths. Endpoints are floor heights, not mesh centres. */
export function theaterWalkways(c:BlockoutSettings):Walkway[]{
 const [,,,,perch]=galleries(c),[px,py,pz]=perch.floor,lane=Math.min(118,256-c.stageWidth/2-18)
 const paths:Walkway[]=[]
 const add=(name:string,from:Point,to:Point,width=5,secret=false)=>paths.push({name,from,to,width,secret})
 add('Throne rear passage',[256,96,91],[256,96,80],6)
 for(const x of [190,322]){
  add('Promenade',[256,96,80],[x,96,80],6)
  add('Opera box approach',[x,96,80],[x,96,102+c.distance*.5])
 }
 add('Upper approach',[322,96,80],[370,96,80])
 add('Upper foot landing',[370,96,80],[370,96,84])
 add('Upper ascent',[370,96,84],[370,126,170])
 add('Upper landing',[370,126,170],[370,126,180])
 add('Lower approach',[190,96,80],[142,96,80])
 add('Lower foot landing',[142,96,80],[142,96,84])
 add('Lower descent',[142,96,84],[142,70,170])
 add('Lower landing',[142,70,170],[142,70,180])
 add('Service entrance',[142,70,180],[lane,70,180],4,true)
 add('Hidden service passage',[lane,70,180],[lane,70,86],4,true)
 add('Service switchback',[lane,70,86],[lane-8,70,86],4,true)
 add('Service ramp landing',[lane-8,70,86],[lane-8,70,90],4,true)
 add('Hidden service ramp',[lane-8,70,90],[lane-8,py,pz],4,true)
 add('Stage apron catwalk',[lane-8,py,pz],[px,py,pz],4,true)
 // Public route from the east box; the service latch remains a discovery shortcut.
 const outer=266+c.stageWidth/2
 add('East stage approach',[322,96,80],[outer,96,80])
 add('East promenade ramp',[outer,96,80],[outer,py,pz])
 add('East promenade connection',[outer,py,pz],[px,py,pz])
 for(const side of [-1,1]){
  const wing=256+side*(c.stageWidth/2+10)
  if(side<0)add('West promenade connection',[px,py,pz],[wing,py,pz])
  add((side<0?'West':'East')+' stage-wing ramp',[wing,py,pz],[wing,py+8,pz+45])
  add((side<0?'West':'East')+' stage bridge',[wing,py+8,pz+45],[256+side*(c.stageWidth/2-8),py+8,pz+45])
 }
 add('Fly gallery approach',[370,126,180],[398,126,180])
 add('Fly gallery ascent',[398,126,180],[398,150,232])
 add('Fly gallery landing',[398,150,232],[398,150,240])
 add('Gondola landing access',[322,96,80],[282,96,80])
 return paths
}
export function theaterGeometry(c:BlockoutSettings,passageOpen=false):Block[]{
 const out:Block[]=[],routes=theaterWalkways(c),spots=galleries(c)
 const gold='#ad8752',stone='#494959',velvet='#543347',shadow='#30303f'
 const box=(name:string,p:Point,s:Point,color:string,solid=false,rotation?:Point,emissive?:number)=>{const b:Block={name,p,s,color,solid,rotation,emissive};out.push(b);return b}
 // Flat turning landings; every slope stays below 30 degrees across calibration limits.
 for(const r of routes){
  const dx=r.to[0]-r.from[0],dy=r.to[1]-r.from[1],dz=r.to[2]-r.from[2]
  const alongX=Math.abs(dx)>.01,length=Math.hypot(dx,dy,dz),angle=alongX?0:-Math.atan2(dy,dz)
  const mid:Point=r.from.map((n,i)=>(n+r.to[i])/2) as Point
  box(r.name+' floor',[mid[0],mid[1]-.3,mid[2]],alongX?[length+r.width,.6,r.width]:[r.width,.6,length+(Math.abs(dy)<.001?r.width:.4)],r.secret?shadow:stone,true,[angle,0,0])
 }
 for(const g of spots){const [x,y,z]=g.floor
  box(g.label+' deck',[x,y-.6,z],[g.width,1.2,g.depth],stone,true)
  box(g.label+' apron',[x,y-2,z],[g.width+.6,1.4,g.depth+.6],velvet)
  box(g.label+' gold belt',[x,y-1.35,z],[g.width+1,.18,g.depth+1],gold)
  for(const side of [-1,1]){
   box(g.label+' bracket',[x+side*g.width*.3,y-5,z],[.5,7,.5],gold)
   box(g.label+' lantern',[x+side*(g.width/2-1),y+2,z-g.depth/2+1],[.4,.8,.4],'#f0c07a',false,undefined,2)
  }
 }
 out.push(...theaterRails(c))
 const lane=Math.min(118,256-c.stageWidth/2-18),gateX=lane+(142-lane)*.35
 box('Service door jamb',[gateX,71.6,177.7],[.4,3.2,.4],gold,true)
 box('Service door jamb',[gateX,71.6,182.3],[.4,3.2,.4],gold,true)
 box('Service door lintel',[gateX,73.3,180],[.4,.3,5],gold,true)
 if(!passageOpen)box('Closed service gate',[gateX,71.5,180],[.3,3,4.2],velvet,true)
 else box('Open service gate',[gateX-2.1,71.5,182.1],[4.2,3,.3],velvet,true)
 const latch=box('Brass service latch',[gateX+.5,71.2,178.4],[.3,.3,.3],'#72b9ba',false,undefined,1);latch.interaction='hatch'
 const winch=box('Gallery rig control',[321,97,108+c.distance*.5],[.8,.7,.6],gold,true);winch.interaction='rig'
 // Human-scale dressing at the close perch gives the colossal stage a size reference.
 const [px,py,pz]=spots[4].floor
 box('Stagehand toolbox',[px+3,py+.4,pz+2],[1.2,.8,.5],velvet,true)
 box('Stagehand 1.8 m scale marker',[px+4,py+.9,pz+3],[.35,1.8,.3],'#728b8b')
 // Layered structural portals: high and low framing leaves the main fight clear.
 for(const [i,z] of [52,122,202,312,414,472].entries()){
  const color=i>3?'#3b3445':gold
  for(const side of [-1,1]){
   const x=256+side*170
   box('Inner theatre pier',[x,136,z],[4,260,5],shadow)
   box('Pier collar',[x,64,z],[9,2,9],color)
   box('Vault haunch',[256+side*133,222,z],[84,3,5],color,false,[0,0,-side*.48])
   box('Suspended lantern cable',[256+side*146,176,z],[.25,62,.25],color)
   box('Suspended lantern',[256+side*146,144,z],[2,4,2],'#dfac63',false,undefined,1.4)
   box('Lower diagonal brace',[256+side*116,30,z],[105,3,4],shadow,false,[0,0,side*.32])
  }
  box('Vault crown',[256,242,z],[192,3,5],color)
  box('Subfloor depth beam',[256,12,z],[340,4,5],shadow)
 }
 for(const x of [88,124,388,424]){
  box('Longitudinal fly rail',[x,224,256],[2,3,450],gold)
  box('Lower longitudinal girder',[x,38,256],[3,3,450],shadow)
 }
 return out
}
