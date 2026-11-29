import type {Block,Point} from './blockout'

export const LANTERN_SWAY_CLIP='Lantern_Sway'
export const LANTERN_SWAY_SECONDS=60
export const LANTERN_RIG_ORIGIN:Point=[256,176,256]
export const isSuspendedLantern=(b:Block)=>b.name==='Suspended lantern'||b.name==='Suspended lantern cable'

/** Each cable and bulb share one rigid bone, anchored at the cable's upper end. */
export function lanternSuspensions(blocks:Block[]){
 return blocks.filter(b=>b.name==='Suspended lantern cable').map((cable,index)=>{
  const lamp=blocks.find(b=>b.name==='Suspended lantern'&&b.p[0]===cable.p[0]&&b.p[2]===cable.p[2])
  if(!lamp)throw new Error('Missing lamp below suspended cable')
  return {index,anchor:[cable.p[0],cable.p[1]+cable.s[1]/2,cable.p[2]] as Point,parts:[cable,lamp]}
 })
}

/** Under one degree, 12–20 second sweeps; the small depth component adds parallax.
 * Integer cycles in 60 seconds keep the exported loop seamless in both clients.
 */
export function lanternSwayQuaternion(seconds:number,index:number):[number,number,number,number]{
 const t=seconds/LANTERN_SWAY_SECONDS*Math.PI*2,phase=index*2.399963229728653
 const z=(.011+(index%3)*.002)*Math.sin(t*[5,4,3][index%3]+phase)
 const x=.004*Math.sin(t*(index%2?2:3)+phase*.71)
 const sx=Math.sin(x/2),cx=Math.cos(x/2),sz=Math.sin(z/2),cz=Math.cos(z/2)
 return [sx*cz,-sx*sz,cx*sz,cx*cz]
}
