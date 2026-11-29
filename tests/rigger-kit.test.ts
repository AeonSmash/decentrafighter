import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,stepThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {probeRiggerKit} from '../tools/probe-rigger-kit'
function run(mode:'low'|'uppercut'|'palm'|'fireball'|'far-kick',facing:1|-1){
 const d=createThroneDuel(true),h=duelHero(d),e=duelRigger(d);d.phase='fighting';h.x=facing===1?80:280
 e.x=h.x+facing*(mode==='fireball'||mode==='far-kick'?200:mode==='uppercut'?94:mode==='palm'?120:44)
 h.facing=facing;e.facing=-facing as 1|-1
 d.director={stage:mode==='low'?'guard':mode==='uppercut'||mode==='palm'?'tell':'approach',ticks:mode==='low'?38:mode==='palm'?48:22,turn:mode==='palm'?3:1,aim:e.facing,move:mode==='palm'?'lunge':'jab'}
 let fired=false
 for(let t=0;t<140;t++){
  const p={...NO_INPUT}
  if(mode==='low'){p.down=true;p.lk=t===0}
  if(mode==='uppercut')p.uppercut=t===2
  if(mode==='fireball')p.fireball=t===0
  if(mode==='far-kick')p.hk=t===0
  if(mode==='palm'){
   if(d.director.stage==='tell'||e.attack&&e.attack.frame<19)p.x=-facing
   else if(!h.blockStun&&!h.stun&&!fired&&(d.director.stage==='recover'||e.attack&&e.attack.frame>=19)){if(Math.abs(e.x-h.x)>100)p.x=facing;else{p.palm=true;fired=true}}
  }
  stepThroneDuel(d,p)
 }
 return d
}
test('four readable openings reward the existing kit in either facing, without bonus damage',()=>{
 for(const facing of [1,-1] as const){
  for(const [mode,key,damage] of [['low','low',7],['uppercut','intercept',20],['palm','palm',18],['fireball','space',10]] as const){
   const d=run(mode,facing);assert.equal(d.answers[key],1,`${mode}/${facing}`);assert.equal(duelRigger(d).hp,180-damage)
   if(mode!=='low')assert.equal(duelHero(d).hp,140,mode)
  }
  assert.equal(duelRigger(run('far-kick',facing)).hp,180,'a distant kick cannot claim the projectile opening')
 }
})
test('responding to the kit openings wins; fixed special repetition is less effective',()=>{
 const read=probeRiggerKit('read-kit');assert.equal(read.phase,'victory');assert.ok(read.hp>70);assert.ok(read.seconds<90)
 for(const key of ['low','intercept','palm','space'] as const)assert.ok(read.answers[key]>0,key)
 for(const mode of ['uppercut-spam','palm-spam','fireball-spam','low-kick-spam'] as const){const spam=probeRiggerKit(mode);assert.ok(spam.phase!=='victory'||spam.hp<read.hp||spam.seconds>read.seconds*1.4,mode)}
})
