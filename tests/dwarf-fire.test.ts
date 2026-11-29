import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DwarfRehearsal} from '../src/ember-dwarf-motion'
import {DWARF_BURN,dwarfTargetPose} from '../src/dwarf-target-pose'
import art from '../src/art/ember-dwarf.json'
const contact=(s:DwarfRehearsal)=>{for(let i=0;i<180&&!s.impact;i++)s.tick();assert.ok(s.impact)}
test('dwarf fire: round effects preserve all character frames and use the two final spare cells',()=>{
 const base=JSON.parse(readFileSync('assets/animations/ember-dwarf-fire-v2/baseline/manifest.json','utf8'))
 for(const [name,clip] of Object.entries(base.animations))assert.deepEqual((art.animations as any)[name],clip);assert.deepEqual(art.molotovBottle,base.molotovBottle)
 assert.equal(base.counts.atlases,4);assert.equal(art.molotovBurst.length,6);assert.equal(art.bodyFlame.length,2)
 for(const c of art.molotovBurst)assert.deepEqual(c.origin,{x:96,y:96})
 assert.ok(art.bodyFlame.every(c=>c.sheet==='ember-dwarf-3.png'&&c.y===768))
})
test('dwarf fire: body ignites on contact, freezes, falls, lands once, smokes and gets up without extra damage',()=>{
 for(const facing of [1,-1] as const){
  const s=new DwarfRehearsal();s.facing=facing;s.drill('molotov');contact(s)
  assert.equal(s.targetBurn!.age,0);assert.equal(s.hits,1);const origin=s.targetX
  for(let i=0;i<10;i++){s.tick();assert.equal(s.targetBurn!.age,0)}
  while(!s.targetLanding)s.tick()
  assert.equal(s.targetBurn!.age,DWARF_BURN.landing);assert.equal(s.hitstop,4)
  assert.equal(s.targetLanding.x,origin+18*facing);assert.equal(s.eventId,1)
  const landing=s.targetLanding.id;for(let i=0;i<4;i++){s.tick();assert.equal(s.targetBurn!.age,32)}
  while(s.targetBurn!.age<50)s.tick()
  const down=dwarfTargetPose(s.targetBurn);assert.equal(down.stage,'down');assert.ok(down.flame>.9);assert.ok(down.head.y<20)
  while(s.targetBurn!.age<90)s.tick()
  const recovery=dwarfTargetPose(s.targetBurn);assert.equal(recovery.flame,0);assert.ok(recovery.smoke>0);assert.equal(recovery.stage,'recovering')
  while(s.targetBurn)s.tick()
  assert.equal(s.targetX,origin+18*facing);assert.equal(s.targetLanding?.id,landing);assert.equal(s.hits,1);assert.equal(s.eventId,1)
  assert.equal(dwarfTargetPose().flame,0)
 }
})
test('dwarf fire: linked limbs stay above the floor, fixed lengths and settled recovery root',()=>{
 for(const crouched of [false,true])for(let age=0;age<=120;age++){
  const p=dwarfTargetPose({age,originX:0,facing:1,crouched})
  for(const q of Object.values(p))if(typeof q==='object')assert.ok(q.y>=0,`floor penetration at ${age}`)
  assert.ok(p.head.y>=9)
  assert.ok(Math.abs(Math.hypot(p.shoulder.x-p.hip.x,p.shoulder.y-p.hip.y)-30)<1e-6)
  assert.ok(Math.abs(Math.hypot(p.elbowL.x-p.shoulder.x,p.elbowL.y-p.shoulder.y)-16)<1e-6)
 }
 const end=dwarfTargetPose({age:120,originX:0,facing:1,crouched:false}),guard=dwarfTargetPose()
 assert.equal(end.hip.x,18);assert.equal(end.hip.y,guard.hip.y);assert.equal(end.angle,guard.angle)
 const duck=dwarfTargetPose(undefined,true),duckHit=dwarfTargetPose({age:0,originX:0,facing:1,crouched:true})
 assert.ok(duck.head.y+9<60);assert.equal(duck.hip.y,duckHit.hip.y);assert.ok(Math.abs(duck.angle-duckHit.angle)<1e-6)
})
test('dwarf fire: blocks and misses never ignite; clear/retry removes all burn and landing state',()=>{
 for(const defense of ['block','miss'] as const){const s=new DwarfRehearsal();s.defense=defense;s.drill('molotov');contact(s);for(let i=0;i<180;i++)s.tick();assert.equal(s.targetBurn,undefined);assert.equal(s.targetLanding,undefined);assert.equal(s.hits,0)}
 const s=new DwarfRehearsal();s.drill('molotov');contact(s);while(!s.targetLanding)s.tick();s.drill('molotov');assert.equal(s.targetBurn,undefined);assert.equal(s.targetLanding,undefined);assert.equal(s.hitstop,0)
})
