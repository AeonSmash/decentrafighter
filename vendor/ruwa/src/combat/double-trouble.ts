/** Shared 60 Hz timing; a grounded four-contact partner combination. */
export const DOUBLE_TROUBLE_TICKS = [6,8,6,12,6,12,16,16,14,12] as const
export const GANANA_TICKS = [6,14,18,16,6,14,6,10,10,8] as const
export const DOUBLE_TROUBLE_DURATION = 108
export const GANANA_MOUNT = {x:-9,y:103}
export const DOUBLE_TROUBLE_CONTACTS = [
 {start:14,end:18,x:52,y:66,damage:5,pushback:1,zone:'body',label:'CROUCH PUNCH'},
 {start:32,end:36,x:43,y:94,damage:7,pushback:1,zone:'head',label:'RIGHT SWING'},
 {start:54,end:58,x:50,y:65,damage:5,pushback:1,zone:'body',label:'GANANA · ONE'},
 {start:74,end:78,x:50,y:96,damage:7,pushback:12,zone:'head',label:'GANANA · TWO'}
] as const
function frameAt(tick:number,ticks:readonly number[]){let t=Math.max(0,tick);for(let i=0;i<ticks.length;i++){if(t<ticks[i])return i;t-=ticks[i]}return ticks.length-1}
export const doubleTroubleFrame=(tick:number)=>frameAt(tick,DOUBLE_TROUBLE_TICKS)
export const gananaFrame=(tick:number,confirmed:boolean)=>!confirmed&&tick>=38?0:frameAt(tick,GANANA_TICKS)
export function doubleTroubleStrike(tick:number,confirmed:boolean){
 const index=DOUBLE_TROUBLE_CONTACTS.findIndex(c=>tick>=c.start&&tick<c.end)
 if(index<0||index>0&&!confirmed)return undefined
 return {...DOUBLE_TROUBLE_CONTACTS[index],index,count:4}
}
const smooth=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
/** One outward-facing companion turns with the back socket, hops out for her
 * punches, then arcs back onto it. All values are in the attack's facing. */
export function gananaPath(tick:number,confirmed:boolean){
 const keys=[
  [0,-9,103],[6,-9,103],[14,-10,74],[20,-10,74],[32,-9,103],
  [38,-5,103],[50,18,103],[82,18,103],[96,-5,103],[108,-9,103]
 ]
 let x=GANANA_MOUNT.x,y=GANANA_MOUNT.y
 for(let i=1;i<keys.length;i++){if(tick<=keys[i][0]){const a=keys[i-1],b=keys[i],u=smooth((tick-a[0])/(b[0]-a[0]));x=a[1]+(b[1]-a[1])*u;y=a[2]+(b[2]-a[2])*u;break}}
 const airborne=confirmed&&tick>=46&&tick<96
 if(airborne){
  const hop=[[46,12,103],[50,26,108],[54,27,69],[62,27,73],[70,27,88],[74,28,89],[80,28,99],[87,16,119],[96,-5,103]]
  for(let i=1;i<hop.length;i++){if(tick<=hop[i][0]){const a=hop[i-1],b=hop[i],u=smooth((tick-a[0])/(b[0]-a[0]));x=a[1]+(b[1]-a[1])*u;y=a[2]+(b[2]-a[2])*u;break}}
 }
 return {x,y,front:tick>=50&&tick<96,mounted:!airborne,facing:(tick>=38&&tick<96?1:-1) as 1|-1}
}
