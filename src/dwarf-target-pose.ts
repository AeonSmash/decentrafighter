/** Articulated rehearsal target, in fixed world units. Not live fighter animation. */
export const DWARF_BURN = { landing:32, extinguish:76, end:120, landingPause:4, displacement:18 }
export type DwarfBurn = { age:number; originX:number; facing:1|-1; crouched:boolean }
export type Point = { x:number; y:number }
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(t:number)=>t*t*(3-2*t)
// Time, hip displacement, hip height, torso angle, feet-in-air amount.
const poses=[
 [0,0,28,.04,0],[6,3,23,.22,0],[18,12,27,.9,1],
 [32,18,11,1.5,1],[37,18,13,1.45,1],[44,18,11,1.5,1],
 [76,18,11,1.5,1],[90,18,15,.85,.35],[105,18,23,.25,0],[120,18,28,0,0]
]
function joint(a:Point,b:Point,l1:number,l2:number,bend:number):Point{
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.001,Math.hypot(dx,dy)),reach=Math.min(d,l1+l2-.001)
 const q=(l1*l1-l2*l2+reach*reach)/(2*reach),h=Math.sqrt(Math.max(0,l1*l1-q*q))
 return {x:a.x+dx/d*q-dy/d*h*bend,y:a.y+dy/d*q+dx/d*h*bend}
}
export function dwarfTargetPose(burn?:DwarfBurn,duck=false,block=false){
 let x=0,y=duck?12:28,angle=duck?.7:0,air=0
 if(burn){
  const age=Math.min(DWARF_BURN.end,burn.age);let i=0;while(i<poses.length-2&&age>poses[i+1][0])i++
  const a=poses[i],b=poses[i+1],t=smooth(Math.max(0,(age-a[0])/(b[0]-a[0])))
  x=mix(a[1],b[1],t);y=mix(a[2],b[2],t);angle=mix(a[3],b[3],t);air=mix(a[4],b[4],t)
  if(burn.crouched){const entry=Math.max(0,1-age/6);y-=16*entry;angle+=.66*entry}
 }
 const hip={x,y},shoulder={x:x+Math.sin(angle)*30,y:y+Math.cos(angle)*30}
 const head={x:shoulder.x+Math.sin(angle)*15,y:shoulder.y+Math.cos(angle)*15+3}
 const footL={x:x+mix(-5,-25,air),y:mix(3,6,air)},footR={x:x+mix(5,-20,air),y:mix(3,8,air)}
 const kneeL=joint(hip,footL,16,18,-1),kneeR=joint(hip,footR,16,18,-1)
 const down=Math.min(1,Math.max(0,(angle-.3)/1.2))
 const raised=burn&&burn.age<26?1:0
 const handL={x:shoulder.x+mix(-11,-15,down),y:mix(shoulder.y+(block?8:raised?7:-23),4,down)}
 const handR={x:shoulder.x+mix(12,-6,down),y:mix(shoulder.y+(raised?4:-24),6,down)}
 const elbowL=joint(shoulder,handL,16,17,-1),elbowR=joint(shoulder,handR,16,17,-1)
 return {hip,shoulder,head,footL,footR,kneeL,kneeR,handL,handR,elbowL,elbowR,angle,
  stage:!burn?'guard':burn.age<DWARF_BURN.landing?'falling':burn.age<DWARF_BURN.extinguish?'down':'recovering',
  flame:burn?Math.min(1,(burn.age+3)/9)*Math.max(0,Math.min(1,(DWARF_BURN.extinguish-burn.age)/18)):0,
  smoke:burn?Math.max(0,Math.min(1,(burn.age-60)/16))*(1-Math.max(0,burn.age-90)/30):0}
}
