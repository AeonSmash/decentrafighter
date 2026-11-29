import scene from '../scene/scene.json'

export const SPAWN_POSITION={...scene.spawnPoints[0].position}
export const GROUND_RETURN_AREA={minX:0,maxX:512,minZ:0,maxZ:512,top:3.2}
type Position={x:number;y:number;z:number}
/** Covers the entire ground plane, including a below-floor fallback for fast falls. */
export function isInGroundReturnArea(p:Position){
 const a=GROUND_RETURN_AREA
 return Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)&&p.x>=a.minX&&p.x<=a.maxX&&p.z>=a.minZ&&p.z<=a.maxZ&&p.y<=a.top
}
/** One request at a time; failed or delayed moves retry at most once per two seconds. */
export class GroundReturn {
 private pending=false
 private cooldown=0
 constructor(private readonly returnToSpawn:()=>Promise<unknown>){}
 update(dt:number,position:Position|undefined){
  this.cooldown=Math.max(0,this.cooldown-Math.max(0,dt))
  if(!position||!isInGroundReturnArea(position)||this.pending||this.cooldown>0)return
  this.pending=true;this.cooldown=2
  void Promise.resolve().then(()=>this.returnToSpawn()).catch(()=>{}).finally(()=>{this.pending=false})
 }
}
