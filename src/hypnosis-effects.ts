import type {PilotState} from '../vendor/ruwa/src/combat/runtime'
/** Bounded geometric spell particles: shared across canvas, WebGL and SDK. */
export function hypnosisEffects(s:PilotState){
 const out:{x:number;y:number;w:number;h:number;color:string;angle:number;opacity:number}[]=[]
 for(const f of s.fighters){
  const a=f.attack
  if(a?.move==='hypnosis'&&a.frame>=12&&a.frame<42){
   const t=a.frame-12,pulse=Math.max(0,(t-12)/18)
   for(let i=0;i<8;i++){
    const angle=i*Math.PI/4+t*.12,r=7+pulse*13
    out.push({x:f.x+a.facing*(40+pulse*48)+Math.cos(angle)*r*.45,y:f.y+102+Math.sin(angle)*r,w:3,h:5,color:i%2?'#8ceeff':'#f29cff',angle,opacity:1-pulse*.7})
   }
  }
  if(f.hypnosisTicks&&f.hp>0){
   const t=90-f.hypnosisTicks
   for(let i=0;i<8;i++){const angle=i*.8+t*.1,r=5+i*1.5
    out.push({x:f.x+Math.cos(angle)*r,y:f.y+110+Math.sin(angle)*r*.6,w:4,h:4,color:i%2?'#8ceeff':'#f29cff',angle,opacity:Math.min(1,f.hypnosisTicks/12)})
   }
  }
 }
 return out
}
