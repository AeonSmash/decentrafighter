import {BOSS,PUPPET,type Encounter} from './encounter'

/** Magnify the entire combat coordinate space, including contacts and effects.
 * Back off only as needed to keep separated fighters and airborne moves visible.
 * The stage and HUD remain independent presentation layers.
 */
export function fightView(e:Encounter){
 const visible=e.combat.fighters.filter(f=>!(f.id===PUPPET&&e.puppetReturn))
 const left=Math.min(...visible.map(f=>f.x-80)),right=Math.max(...visible.map(f=>f.x+80))
 const top=Math.max(...visible.map(f=>f.y+(f.id===BOSS?168:150)))
 const zoom=Math.min(2,960/Math.max(480,right-left),326/Math.max(163,top))
 const half=480/zoom,center=half>=480?480:Math.max(half,Math.min(960-half,(left+right)/2))
 return {zoom,center,x:(x:number)=>480+(x-center)*zoom}
}
