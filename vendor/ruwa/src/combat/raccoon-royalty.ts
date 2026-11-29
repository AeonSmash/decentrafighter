/** Opt-in Empress pilot. All clocks are unfrozen 60 Hz action ticks. */
export const ROYALTY = {startup:40,active:48,recovery:50,duration:138,cooldown:240,retreat:38} as const
export const ROYALTY_EXPOSURES = [6,8,10,16,20,22,12,16,16,12] as const
export const ROYALTY_CONTACTS = [
 {start:40,end:44,x:100,y:40,damage:8,pushback:1,zone:'body'},
 {start:62,end:66,x:102,y:76,damage:8,pushback:1,zone:'body'},
 {start:84,end:88,x:104,y:62,damage:12,pushback:20,zone:'body'}
] as const
export function royaltyFrame(tick:number){
 let t=Math.max(0,tick)
 for(let i=0;i<10;i++){if(t<ROYALTY_EXPOSURES[i])return i;t-=ROYALTY_EXPOSURES[i]}
 return 9
}
export function royaltyStrike(tick:number,confirmed:boolean){
 const index=ROYALTY_CONTACTS.findIndex(c=>tick>=c.start&&tick<c.end)
 if(index<0||index>0&&!confirmed)return undefined
 return {...ROYALTY_CONTACTS[index],index,count:3}
}
export const smooth=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
export interface RoyalRaccoon {id:number;x:number;y:number;pose:number;facing:1|-1;opacity:number;phase:'approach'|'contact'|'retreat'}
/** Paw landmark measured from the original contact drawing, relative to shoulder root. */
export const ROYALTY_PAW={x:17,y:-2}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*smooth(t)
/** Exactly three bounded animals. Fixed paths never home onto a moving victim. */
export function royalRaccoons(tick:number):RoyalRaccoon[]{
 return ROYALTY_CONTACTS.flatMap<RoyalRaccoon>((c,id)=>{
  const age=tick-(c.start-32),contactX=c.x-ROYALTY_PAW.x,contactY=c.y-ROYALTY_PAW.y
  if(age<0||age>=78)return []
  if(age<18)return [{id,x:lerp(-24,32,age/18),y:13,pose:age<4?0:Math.floor(age/3)%2,facing:1,opacity:Math.min(1,age/4),phase:'approach'}]
  if(age<32){const u=(age-18)/14;return [{id,x:lerp(32,contactX,u),y:lerp(13,contactY,u)+Math.sin(Math.PI*u)*10,pose:age<22?2:age<28?3:4,facing:1,opacity:1,phase:'approach'}]}
  if(age<36)return [{id,x:contactX,y:contactY,pose:4,facing:1,opacity:1,phase:'contact'}]
  if(age<46){const u=(age-36)/10;return [{id,x:lerp(contactX,contactX-7,u),y:lerp(contactY,13,u),pose:age<40?5:6,facing:1,opacity:1,phase:'retreat'}]}
  if(age<52)return [{id,x:contactX-7,y:13,pose:age<49?7:8,facing:1,opacity:1,phase:'retreat'}]
  const u=(age-52)/26
  return [{id,x:lerp(contactX-7,-24,u),y:13+Math.sin(Math.PI*((age-52)%8)/8)*3,pose:age<56?9:Math.floor(age/3)%2,facing:age<56?1:-1,opacity:Math.min(1,(78-age)/6),phase:'retreat'}]
 })
}
