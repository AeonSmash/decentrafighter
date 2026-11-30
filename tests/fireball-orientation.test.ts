import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {fireProjectileEffects} from '../src/fire-projectiles'
import {nativePlaneUvs} from '../src/native-plane-uv'

test('native fireball head leads its tail in both directions, every tile and strength',()=>{
 for(const facing of [-1,1] as const)for(const heavy of [false,true]){
  const d=createThroneDuel(),[hero,enemy]=d.combat.fighters
  d.combat.width=1000;hero.x=500;enemy.x=hero.x+facing*280;hero.facing=facing;enemy.facing=-facing as 1|-1
  stepCombat(d.combat,{0:{...NO_INPUT,down:true},2:NO_INPUT})
  stepCombat(d.combat,{0:{...NO_INPUT,down:true,x:facing},2:NO_INPUT})
  stepCombat(d.combat,{0:{...NO_INPUT,x:facing,lp:!heavy,hp:heavy},2:NO_INPUT})
  for(let i=0;i<60&&!d.combat.projectiles.length;i++)stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT})
  const p=d.combat.projectiles[0];assert.ok(p);assert.equal(Math.sign(p.vx),facing)
  for(let frame=0;frame<4;frame++){
   p.life=120-frame*3
   const before=JSON.stringify(p),fx=fireProjectileEffects(d).find(e=>e.tile!==undefined&&e.tile<4)!
   assert.ok(fx);assert.equal(JSON.stringify(p),before,'rendering must not mutate projectile physics')
   const left=fx.tile!%4/4,uv=nativePlaneUvs(left,.75,left+.25,1,!!fx.flip)
   // Same logical bounds captureShowSprites sends to spectators from native -Z planes.
   const [screenLeft,screenRight]=[uv[0],uv[4]]
   const worldX=(sourceX:number)=>fx.x+((left+sourceX*.25-screenLeft)/(screenRight-screenLeft)-.5)*fx.w
   // In the authored atlas the bright head is at 76%, the tapering tail at 15%.
   assert.ok((worldX(.76)-worldX(.15))*facing>0,'head must lead the tail')
   assert.ok(Math.abs(worldX(.76)-p.x)<fx.w*.03,'head stays aligned to the real projectile')
   assert.equal(uv[1],.75);assert.equal(uv[3],1,'vertical atlas orientation remains upright')
  }
 }
})
