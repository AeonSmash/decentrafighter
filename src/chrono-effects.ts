import type {ThroneDuel} from './throne-duel'
import type {DuelEffect} from './duel-feedback'
import art from './art/chrono-fx.json'
import {CHRONO_STATURE} from '../vendor/ruwa/src/combat/chrono-kit'
const ease=(n:number)=>{const u=Math.max(0,Math.min(1,n));return u*u*(3-2*u)}
type RallySprite={index:number;x:number;y:number;w:number;flip:boolean;pose:number}
const rallies=new WeakMap<ThroneDuel['combat'],{frame:number;returnAge:number;active:boolean;last:RallySprite[];returnFrom:RallySprite[]}>()
export function chronoEffects(d:ThroneDuel):DuelEffect[]{
 const s=d.combat,h=s.fighters[0],enemy=s.fighters[1],a=h.attack,out:DuelEffect[]=[]
 if(d.fighter!=='chrono-t')return out
 const sprite=(clip:keyof typeof art.clips,pose:number,x:number,y:number,w:number,flip=false,opacity=1)=>out.push({x,y,w,h:w,color:'#ffffff',angle:0,flip,opacity,path:'chrono-t-v1/fx.png',cell:art.clips[clip][Math.max(0,Math.min(9,pose))]})
 for(const p of s.projectiles)if(p.move==='chrono-meteor')sprite('meteor-fx',Math.floor((90-p.life)/3)%10,p.x-Math.sign(p.vx)*p.width*.5,p.y,p.width*2.25,p.vx<0)
 for(const ev of s.events){
  if(ev.move!=='chrono-meteor'||!['hit','block','miss'].includes(ev.kind))continue
  const age=enemy.impact?.id===ev.id?enemy.impact.age:s.frame-ev.frame
  if(age>=0&&age<40)sprite('meteor-burst',Math.floor(age/4),ev.x,Math.max(42,ev.y),ev.kind==='block'?78:140,false,age>30?(40-age)/10:1)
 }
 let rally=rallies.get(s)
 if(!rally){rally={frame:-1,returnAge:0,active:false,last:[],returnFrom:[]};rallies.set(s,rally)}
 if(a?.move==='chrono-swarm'){
  const dir=a.facing,t=a.frame,origin={x:h.x+dir*4,y:h.y+83*CHRONO_STATURE}
  rally.active=true;rally.returnAge=0;rally.last=[]
  for(let i=0;i<3;i++){
   const hit=[28,42,56][i],start=8+i*6,finish=hit+22
   if(t<start||t>=finish)continue
   const whiff=t>=32&&!a.confirmed
   if(whiff&&t>=50)continue
   const u=whiff?ease((32-start)/(hit-start))*(1-ease((t-32)/18)):t<hit?ease((t-start)/(hit-start)):1-ease((t-hit)/22),contact={x:h.x+dir*([85,89,86][i]-17),y:h.y+[59,90,42][i]-5}
   const x=origin.x+(contact.x-origin.x)*u,y=origin.y+(contact.y-origin.y)*u+Math.sin(Math.PI*u)*25
   const pose=whiff?i*3+2:t<hit?i*3:t<hit+4?i*3+1:i*3+2
   rally.last.push({index:i,x,y,w:32+24*u,flip:dir<0,pose})
   sprite('mural-friends',pose,x,y,32+24*u,dir<0)
  }
 }else{
  if(rally.active){rally.returnFrom=rally.last.map(p=>({...p}));rally.returnAge=0;rally.active=false}
  if(rally.returnFrom.length&&rally.returnAge<18){
   if(rally.frame!==s.frame&&!s.hitStop)rally.returnAge++
   const u=ease(rally.returnAge/18),origin={x:h.x+h.facing*4,y:h.y+83*CHRONO_STATURE}
   for(const p of rally.returnFrom)sprite('mural-friends',p.index*3+2,p.x+(origin.x-p.x)*u,p.y+(origin.y-p.y)*u+Math.sin(Math.PI*u)*14,p.w+(24-p.w)*u,p.flip,1-u*.5)
  }
 }
 rally.frame=s.frame
 if(a?.move==='chrono-warp'&&a.frame<32){
  const x=h.warpDestination??h.x,age=a.frame,rad=17+4*Math.sin(age*.25)
  for(const side of [-1,1])out.push({x:x+side*rad,y:35,w:2,h:64,color:'#be92ff',angle:side*.15,opacity:.65})
  out.push({x,y:3,w:42,h:3,color:'#f676e1',angle:0})
 }
 if(enemy.timeFrozen){
  const remaining=enemy.timeFrozen/72
  for(let i=0;i<6;i++){const angle=i*Math.PI/3;out.push({x:enemy.x+Math.cos(angle)*39,y:enemy.y+70+Math.sin(angle)*53,w:7,h:2,color:i/6<remaining?'#87f7e2':'#725889',angle})}
 }
 return out
}
