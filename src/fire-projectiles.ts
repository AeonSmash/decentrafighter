import type {ThroneDuel} from './throne-duel'
import type {DuelEffect} from './duel-feedback'
import {dwarfArt} from './dwarf-fighter-art'
import {furnaceSocket} from '../vendor/ruwa/src/combat/pocket-furnace'

/** Artwork follows real projectile centres and contact receipts; no extra hitboxes. */
export function fireProjectileEffects(d:ThroneDuel):DuelEffect[]{
 const out:DuelEffect[]=[]
 for(const p of d.combat.projectiles){
  const facing=Math.sign(p.vx)||1,age=p.move==='dwarf-molotov'?120-p.life:Math.abs(p.life)
  if(p.move==='dwarf-molotov'){
   const spin=age*.18*facing
   out.push({x:p.x,y:p.y,w:54,h:54,color:'#ffffff',angle:spin,cell:dwarfArt.molotovBottle})
   // Neck/wick rotates with the bottle; sparks trail behind its true arc.
   out.push({x:p.x-Math.sin(spin)*11,y:p.y+Math.cos(spin)*11+6,w:15,h:25,color:'#ffffff',angle:spin*.3,tile:8+Math.floor(age/3)%4})
   for(let i=1;i<=2;i++)out.push({x:p.x-p.vx/60*i*2,y:p.y-(p.vy??0)/60*i*2,w:16+i*5,h:19+i*4,color:'#ffffff',angle:0,tile:12+Math.min(3,i),opacity:.28/i})
  }else if(p.owner===0&&p.move.startsWith('fireball')){
   const w=p.width*(p.empowered?2.8:2.4),h=p.height*(p.empowered?1.9:1.6)
   out.push({x:p.x-facing*w*.24,y:p.y,w,h,color:'#ffffff',angle:0,flip:facing<0,tile:Math.abs(Math.floor(p.life/3))%4})
  }
 }
 for(const f of d.combat.fighters){
  const a=f.attack;if(!a||a.move!=='dwarf-breath'||a.frame<24||a.frame>=48)continue
  const age=a.frame-24,smoke=age>=16,length=smoke?82:129,start=smoke?29:15
  // Authored open mouth: +34 across, 58 above the soles. The visible fire
  // starts inside the tile's transparent tail margin; overlap that tail at the lips.
  out.push({x:f.x+a.facing*(start+length/2),y:f.y+59,w:length,h:smoke?38:34,color:'#ffffff',angle:0,flip:a.facing<0,tile:smoke?12+Math.min(3,Math.floor((age-16)/2)):Math.floor(age/4)%4,opacity:smoke?(24-age)/8*.5:1})
 }
 const pair=d.combat.furnace
 if(pair&&!pair.released){
  const f=d.combat.fighters.find(f=>f.id===pair.target)
  if(f){const socket=furnaceSocket(f);out.push({x:f.x+f.facing*socket.x,y:f.y+socket.y,w:28,h:28,color:'#ffffff',angle:pair.facing*.14,cell:dwarfArt.molotovBottle})}
 }
 for(const e of d.combat.events){
  const fire=e.move==='dwarf-breath'||e.move==='dwarf-molotov'||e.move==='dwarf-furnace'||e.actor===0&&e.move?.startsWith('fireball')
  if(!fire||!(e.kind==='hit'||e.kind==='block'||e.kind==='miss'&&e.move==='dwarf-molotov'&&e.y<10))continue
  const target=d.combat.fighters.find(f=>f.id===e.target)
  // Combat frames tick through hitstop; the impact receipt owns its held clock.
  const age=target?.impact?.id===e.id?Math.max(target.impact.age,d.finishTicks):d.combat.frame-e.frame+d.finishTicks
  if(age<0||age>=30)continue
  const stage=Math.min(3,Math.floor(age/7)),molotov=e.move?.startsWith('dwarf'),size=e.kind==='block'?48:molotov?104:70
  out.push({x:e.x,y:Math.max(size*.3,e.y),w:size,h:size,color:'#ffffff',angle:0,tile:4+stage,opacity:age<21?1:Math.max(0,(30-age)/9)})
 }
 return out
}
