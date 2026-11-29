import {attackBox,MOVES} from '../vendor/ruwa/src/combat/runtime'
import {duelRigger,type ThroneDuel,DUEL_WIDTH,victoryProgress,bossRevealProgress} from './throne-duel'
import {stagePosition,type BlockoutSettings,type Block,type Point} from './blockout'

export function duelScale(c:BlockoutSettings){return Math.min(c.fighterHeight/112,(c.stageWidth-24)/DUEL_WIDTH)}
export function duelPosition(c:BlockoutSettings,x:number,y=0):Point{const [cx,sy,sz]=stagePosition(c),s=duelScale(c);return [cx+(x-DUEL_WIDTH/2)*s,sy+y*s,sz-.7]}
/** Mechanical blocking rig. Connected limb segments, with contact driven by core boxes. */
export function riggerPose(d:ThroneDuel):Block[]{
 const f=duelRigger(d),ai=d.director,a=f.attack,m=a?MOVES[a.move]:null,facing=a?.facing??f.facing
 // Sample the intended contact through startup/recovery too, so limbs extend and
 // retract continuously instead of snapping only during the active hit frames.
 const box=a&&m?attackBox({...f,attack:{...a,frame:m.startup}}):null
 const windup=ai.stage==='tell',guard=f.guarding||f.blockStun>0||ai.stage==='reset'||ai.stage==='riposte'
 const low=!!a?.move.startsWith('low-')||(windup&&ai.move==='sweep')||f.crouching
 const hip=low?29:48,head=low?73:103,parts:Block[]=[]
 const recoil=f.reaction?.kind==='hurt'?-facing*.28*Math.max(0,1-f.reaction.age/Math.max(1,f.reaction.duration)):0
 const lean=recoil+(windup?(ai.move==='lunge'?-.24:ai.move==='sweep'?.12:-.09)*facing:guard?-.08*facing:0)
 const upper=(x:number,y:number,z:number):Point=>[x+lean*(y-hip),y,z]
 const add=(name:string,p:Point,s:Point,color:string,rotation?:Point)=>parts.push({name,p,s,color,rotation})
 const segment=(name:string,p:Point,q:Point,width:number,color:string)=>{const dx=q[0]-p[0],dy=q[1]-p[1];add(name,[(p[0]+q[0])/2,(p[1]+q[1])/2,p[2]],[Math.hypot(dx,dy),width,width],color,[0,0,Math.atan2(dy,dx)])}
 const limb=(name:string,start:Point,end:Point,length:number,bend:number)=>{
  const dx=end[0]-start[0],dy=end[1]-start[1],distance=Math.max(.01,Math.hypot(dx,dy)),reach=Math.min(distance,length*2-.01),ex=start[0]+dx/distance*reach,ey=start[1]+dy/distance*reach
  const h=Math.sqrt(Math.max(0,length*length-reach*reach/4)),joint:Point=[(start[0]+ex)/2-dy/distance*h*bend,(start[1]+ey)/2+dx/distance*h*bend,start[2]]
  segment(name+' upper',start,joint,7,'#b28b59');segment(name+' lower',joint,[ex,ey,start[2]],6,'#d1ad72');add(name+' joint',joint,[9,9,9],'#5c3c4c');add(name+' tip',[ex,ey,start[2]],[9,8,10],'#e3d5b5')
 }
 add('Puppet pelvis',[0,hip,0],[25,14,15],'#6b344b')
 add('Puppet torso',upper(0,hip+22,0),[30,36,18],'#8a415b',[0,0,-Math.atan(lean)])
 add('Puppet collar',upper(0,head-21,0),[35,5,19],'#d0a664')
 add('Puppet mask',upper(0,head,-1),[26,28,18],'#e9dcc2')
 for(const side of [-1,1])add('Puppet eye '+side,upper(side*6,head+3,-10.5),[5,6,1],'#261a2d')
 add('Puppet mouth',upper(0,head-8,-10.5),[13,3,1],'#261a2d')
 const active=!!a&&!!m&&a.frame>=m.startup&&a.frame<m.startup+m.active
 const extension=a&&m?(a.frame<m.startup?a.frame/m.startup:active?1:Math.max(0,1-(a.frame-m.startup-m.active)/m.recovery)):0
 const sweep=a?.move==='low-hk',contact=box?[facing>0?box.x+box.width-f.x:box.x-f.x,box.y+box.height/2-f.y,-4] as Point:null
 const hand:Point=upper(facing*(windup&&ai.move==='lunge'?-26:windup?8:guard?22:25),guard||windup?head-12:hip+34,-5)
 if(contact&&!sweep){hand[0]+=(contact[0]-hand[0])*extension;hand[1]+=(contact[1]-hand[1])*extension}
 limb('Rear arm',upper(-facing*16,hip+32,3),upper(guard?facing*12:-facing*20,guard?hip+30:hip+15,3),24,-facing)
 limb('Striking arm',upper(facing*14,hip+32,-5),hand,34,-facing)
 const walk=Math.sin(d.combat.frame*.24)*Math.min(8,Math.abs(f.vx)/12)
 limb('Support leg',[-facing*9,hip,2],[-facing*15-walk,4+Math.max(0,-walk*.6),2],26,-facing)
 const foot:Point=[facing*16+walk,4+Math.max(0,walk*.6)+(windup&&ai.move==='sweep'?10:0),-4]
 if(contact&&sweep){foot[0]+=(contact[0]-foot[0])*extension;foot[1]+=(contact[1]-foot[1])*extension}
 limb('Leading leg',[facing*9,hip,-4],foot,sweep?38:26,facing)
 for(const side of [-1,1])segment('Puppet string '+side,upper(side*16,hip+38,8),[side*24,180,8],.5,'#ad975d')
 if(f.hp<=0||f.knockdown){
  const reaction=f.reaction,amount=f.hp<=0?Math.min(1,(d.finishTicks+1)/18):reaction?Math.min(1,reaction.age/8,Math.max(0,f.knockdown/14)):1
  for(const p of parts){const x=p.p[0],y=p.p[1];p.p=[x+(x*.3+y*.75-x)*amount,y+(Math.max(4,y*.2-x*.25)-y)*amount,p.p[2]];p.rotation=[0,0,(p.rotation?.[2]??0)-1.2*amount]}
 }
 return parts
}
/** Departed riggers disappear from their stations as the run advances. */
export function isActiveRiggerBlock(name:string,d?:ThroneDuel|null){return name.startsWith('Rigger 1 ')||!!d&&d.encounter>=2&&name.startsWith('Rigger -1 ')}
/** Keep inactive scenery behind the flat fighter plane during combat. */
export function stationSetback(name:string,c:BlockoutSettings){return name.startsWith('Rigger ')||name==='Anchor cable'?c.fighterHeight*.22:0}
export function maskShift(name:string,x:number,c:BlockoutSettings,d:ThroneDuel|null){
 return name.startsWith('Closed mask')||name.startsWith('Mask eye')||name.startsWith('Mask cheek')?(x<256?-1:1)*c.fighterHeight*(d?.encounter===3?1.05*bossRevealProgress(d):.065*victoryProgress(d)):0
}

/** Presentation-only reveal. Viewer decks and their colliders are never moved. */
export function curtainLift(c:BlockoutSettings,d:ThroneDuel|null){return c.fighterHeight*2.5*bossRevealProgress(d)}
export function hiddenStagePiece(name:string,d:ThroneDuel|null){
 return !!d&&(isActiveRiggerBlock(name,d)||(name==='Mask mouth'&&bossRevealProgress(d)>0))
}
export function theaterRigAngle(time:number,motion:number,d:ThroneDuel|null){
 const idle=Math.sin(time*.45+motion*.3)*.08
 if(!d||d.encounter!==3)return idle*(1-victoryProgress(d))
 // Only non-solid decorative rig spans receive this articulation.
 if(d.phase==='victory')return idle*(1-victoryProgress(d))
 const a=duelRigger(d).attack,tell=d.director.stage==='tell'&&d.phase==='fighting'
 const power=a?(a.frame<18?.10:.16*Math.max(0,1-(a.frame-18)/45)):tell?.10*(1-d.director.ticks/72):0
 return idle*.35+Math.sin(motion*.8+d.combat.frame*.04)*power
}
