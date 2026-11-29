import type {Block,BlockoutSettings,Point} from './blockout'

export type TransitStop='throne'|'stage'
export const TRANSIT_SECONDS=14
export const TRANSIT_TIMEOUT=20
export const TRANSIT_LIFT=10
export function transitStops(c:BlockoutSettings):Record<TransitStop,{label:string;floor:Point}>{
 return {throne:{label:'Throne landing',floor:[282,96,80]},stage:{label:'Stage wing',floor:[266+c.stageWidth/2,96+c.stageElevation,102+c.distance]}}
}
export const otherStop=(s:TransitStop):TransitStop=>s==='throne'?'stage':'throne'
export function transitCamera(c:BlockoutSettings,p:Point){
 const dx=256-p[0],dz=102+c.distance-p[2],length=Math.hypot(dx,dz)||1
 return {position:[p[0]+dx/length*1.15,p[1]+2.2,p[2]+dz/length*1.15] as Point,target:[256,96+c.stageElevation+c.fighterHeight*.55,102+c.distance] as Point}
}
export function nearStop(p:Point|undefined,floor:Point,radius=5){return !!p&&Math.hypot(p[0]-floor[0],p[2]-floor[2])<=radius&&Math.abs(p[1]-floor[1])<3}
/** No frame-count dependency. Native carriage follows the renderer's actual avatar position. */
export function transitPosition(c:BlockoutSettings,from:TransitStop,seconds:number):Point{
 const stops=transitStops(c),a=stops[from].floor,b=stops[otherStop(from)].floor,t=Math.max(0,Math.min(TRANSIT_SECONDS,seconds))
 const altitude=Math.max(a[1],b[1])+TRANSIT_LIFT
 if(t<1.5)return [a[0],a[1]+(altitude-a[1])*t/1.5,a[2]]
 if(t>12.5)return [b[0],b[1]+(altitude-b[1])*(14-t)/1.5,b[2]]
 const cruise=(t-1.5)/11
 return [a[0]+(b[0]-a[0])*cruise,altitude,a[2]+(b[2]-a[2])*cruise]
}
/** Compact brass-and-walnut observation car. Open sides allow ordinary walk-off at either dock. */
export function gondolaGeometry():Block[]{
 const blocks:Block[]=[]
 const box=(name:string,p:Point,s:Point,color:string)=>blocks.push({name:'Gondola '+name,p,s,color})
 box('floor',[0,-.14,0],[3.6,.28,3.6],'#9d7e61')
 box('gold sill',[0,-.32,0],[3.85,.12,3.85],'#d6b374')
 for(const z of [-1.65,1.65]){
  box('velvet apron',[0,.42,z],[3.4,.72,.12],'#543347')
  box('gold rail',[0,1.12,z],[3.5,.12,.12],'#d6b374')
 }
 for(const x of [-1.65,1.65])for(const z of [-1.65,1.65])box('gold post',[x,1.5,z],[.12,3,.12],'#d6b374')
 for(const side of [-1,1]){
  box('gold crown',[0,3.2,side*1.8],[3.8,.14,.16],'#d6b374')
  box('gold crown',[side*1.8,3.2,0],[.16,.14,3.8],'#d6b374')
 }
 return blocks
}
