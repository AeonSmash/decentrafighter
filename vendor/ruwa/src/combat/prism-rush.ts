/** A committed short step, palm receipt, then a confirmed Ganana knockback. */
export const PRISM_RUSH={startup:22,active:24,recovery:38,cooldown:240,stepStart:6,stepEnd:22,step:1.5,spacing:60} as const
export const PRISM_RUSH_TICKS=[6,8,8,8,8,8,8,10,10,10] as const
export const PRISM_RUSH_CONTACTS=[
 {start:22,end:26,x:56,y:94,damage:9,pushback:1,zone:'head',knockdown:false},
 {start:42,end:46,x:58,y:92,damage:16,pushback:18,zone:'head',knockdown:true}
] as const
export function prismRushFrame(tick:number){let t=Math.max(0,tick);for(let i=0;i<10;i++){if(t<PRISM_RUSH_TICKS[i])return i;t-=PRISM_RUSH_TICKS[i]}return 9}
export function prismRushStrike(tick:number,confirmed:boolean){
 const index=PRISM_RUSH_CONTACTS.findIndex(c=>tick>=c.start&&tick<c.end)
 if(index<0||index>0&&!confirmed)return
 return {...PRISM_RUSH_CONTACTS[index],index,count:2}
}
