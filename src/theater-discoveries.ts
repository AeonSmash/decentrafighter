import type {Block,BlockoutSettings,Point} from './blockout'
import type {GalleryView} from './theater'
export type DiscoveryId='masks'|'rig'|'overlook'
export interface Discovery {id:DiscoveryId;title:string;action:string;detail:string;floor:Point;view:GalleryView}
export function discoveryStops(c:BlockoutSettings):Discovery[]{
 const y=88+c.stageElevation,z=57+c.distance
 return [
  {id:'masks',title:"The Maskmaker's Shelf",action:'Inspect the masks',detail:'Three faces, one theater. These small stage masks show how a change of angle turns a smile into a scowl.',floor:[250,y,z+2.4],view:'backstage'},
  {id:'rig',title:'The Little Rigger',action:'Turn the brass crank',detail:'A tiny rehearsal before the big show. The crank lifts the puppet, lets it bow, then lowers it to rest.',floor:[329,96,194],view:'east'},
  {id:'overlook',title:'Above the Strings',action:'Discover the overlook',detail:'Look across the suspended walkways and down toward the stage. Follow the ramp back to the opera box, or take the stage gondola home.',floor:[401.7,150,244],view:'loft'}
 ]
}
export function discoveryReach(p:Point|undefined,d:Discovery){return !!p&&Math.abs(p[1]-d.floor[1])<3&&Math.hypot(p[0]-d.floor[0],p[2]-d.floor[2])<=5}
export class TheaterDiscoveries {
 readonly visited=new Set<DiscoveryId>();active:DiscoveryId|null=null;remaining=0;private cooldown=0
 constructor(readonly stops:Discovery[]){}
 activate(id:DiscoveryId,p:Point|undefined,available=true){
  const d=this.stops.find(s=>s.id===id)
  if(!available||!d||this.cooldown>0||!discoveryReach(p,d))return false
  this.active=id;this.remaining=8;this.cooldown=1;this.visited.add(id);return true
 }
 update(dt:number,available=true){this.cooldown=Math.max(0,this.cooldown-dt);this.remaining=Math.max(0,this.remaining-dt);if(!available||!this.remaining){this.active=null;this.remaining=0}}
 get detail(){return this.stops.find(d=>d.id===this.active)}
 get rigProgress(){return this.active==='rig'?Math.min(1,(8-this.remaining)/6):1}
}
/** Original mechanical choreography; ends at exactly the resting transform. */
export function miniatureRigPose(t:number){
 if(t<=0||t>=1)return {lift:0,turn:0,bow:0}
 const envelope=Math.sin(Math.PI*t)**2
 return {lift:.65*envelope,turn:.32*Math.sin(t*Math.PI*4)*envelope,bow:.3*Math.sin(t*Math.PI*2)*envelope}
}
export const MINI_RIG:Block={name:'Rigger -1 torso',p:[329,97.828,194],s:[.3864,.4692,.2208],color:'#ffffff'}
export interface TheaterSign {id:string;p:Point;text:string;kind:'fight'|'explore'}
export function theaterSigns(c:BlockoutSettings):TheaterSign[]{
 const y=88+c.stageElevation,z=57+c.distance
 return [
  {id:'welcome',p:[247,98.7,99],text:'TAKE THE THRONE →\nChoose your fighter · 5 minute challenge',kind:'fight'},
  {id:'junction',p:[256,98.7,83],text:'EXPLORE THE THEATER\n← Lower gallery   |   Gondola & stage →',kind:'explore'},
  {id:'east-fork',p:[321,98.7,83],text:'↑ Opera box · Little Rigger\n→ Stage ramp · Upper gallery',kind:'explore'},
  {id:'upper-fork',p:[370,98.7,81],text:'↑ Upper gallery & overlook\n→ Stage on foot',kind:'explore'},
  {id:'fly',p:[373,128.7,183],text:'ABOVE THE STRINGS →\nFollow the high ramp',kind:'explore'},
  {id:'promenade',p:[256,y+2.6,z+3],text:'THE MASKMAKER’S SHELF ←\nStage access: follow either wing ramp',kind:'explore'},
  {id:'stage-return',p:[266+c.stageWidth/2,98+c.stageElevation,102+c.distance+3],text:'GONDOLA TO THRONE\nClick the brass boarding console',kind:'explore'},
  {id:'dock',p:[282,98.7,83],text:'GONDOLA TO STAGE\nClick the brass console · 15 sec',kind:'explore'}
 ]
}
/** Shallow brass arrows sit on existing floors, with small glow dots as route cues. */
export function navigationMarkers(c:BlockoutSettings):Block[]{
 const routes:{from:Point;to:Point;fight?:boolean}[]=[
  {from:[250,96,96],to:[254.6,96,101.8],fight:true},
  {from:[255.5,96,94],to:[256,96,81]},
  {from:[260,96,80],to:[279,96,80]},
  {from:[289,96,80],to:[320,96,80]},
  {from:[322,96,87],to:[322,96,183]},
  {from:[331,96,80],to:[366,96,80]},
  {from:[375,126,180],to:[395,126,180]}
 ]
 const out:Block[]=[]
 for(const r of routes){const dx=r.to[0]-r.from[0],dz=r.to[2]-r.from[2],len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz)
  for(let t=0;t<=len;t+=8){const x=r.from[0]+dx*t/len,z=r.from[2]+dz*t/len
   for(const side of [-1,1])out.push({name:'Navigation arrow',p:[x+Math.cos(angle)*side*.18,r.from[1]+.025,z-Math.sin(angle)*side*.18],s:[.07,.025,.6],rotation:[0,angle+side*.65,0],color:'#dcc394'})
   out.push({name:'Navigation glow',p:[x-dx/len*.7,r.from[1]+.025,z-dz/len*.7],s:[.1,.025,.1],color:r.fight?'#ffcf6b':'#81caca',emissive:.6})
  }
 }
 return out
}
export function discoveryFixtures(c:BlockoutSettings):Block[]{
 const out:Block[]=[]
 for(const d of discoveryStops(c)){const [x,y,z]=d.floor
  out.push({name:'Discovery walnut plinth',p:[x,y+.45,z],s:d.id==='masks'?[3,.9,.8]:[1.3,.9,.8],color:'#b59a85',solid:true})
  out.push({name:'Discovery gold lip',p:[x,y+.94,z],s:d.id==='masks'?[3.2,.12,.95]:[1.5,.12,.95],color:'#dcc394'})
 }
 return out
}
