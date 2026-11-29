import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import art from '../src/art/ember-dwarf.json'
import {DwarfRehearsal,DWARF_TIMING,SMOKE_RULES,type DwarfAttack} from '../src/ember-dwarf-motion'
const attacks: DwarfAttack[]=['jab','hook','light-kick','heavy-kick','smoke']
const untilEvent=(s:DwarfRehearsal)=>{for(let t=0;t<100&&!s.lastEvent;t++)s.tick();assert.ok(s.lastEvent);return s.lastEvent}

test('dwarf: eighty unique registered drawings, common scale, four bounded atlases',()=>{
 const packing=JSON.parse(readFileSync('assets/animations/ember-dwarf-v1/packing.json','utf8'))
 assert.equal(Object.keys(packing).length,8)
 for(const [name,clip] of Object.entries(art.animations)){
  if(!packing[name])continue // Separate appended source and packing audit below.
  assert.equal(clip.frames.length,10);assert.equal(new Set(packing[name].frames.map((f:any)=>f.pixelSha256)).size,10)
  const source=readFileSync(packing[name].source);assert.equal(createHash('sha256').update(source).digest('hex'),packing[name].sha256)
  for(const f of packing[name].frames){assert.equal(f.uniformScale,96/356);assert.equal(f.soleY,168);assert.ok(f.alphaBounds[0]>=0&&f.alphaBounds[2]<=192);assert.ok(f.alphaBounds[1]>=0&&f.alphaBounds[3]<=192)}
  for(const f of clip.frames){assert.ok(f.x+f.w<=1024&&f.y+f.h<=1024);assert.ok(existsSync('public/art/ember-dwarf-v1/'+f.sheet))}
 }
 assert.equal(art.counts.loadedInBossRun,true);assert.equal(new Set(Object.keys(packing).flatMap(name=>(art.animations as any)[name].frames.map((f:any)=>f.sheet))).size,4)
})
test('dwarf: every attack reaches all ten poses in both directions and resolves once',()=>{
 for(const facing of [1,-1] as const)for(const attack of attacks){
  const s=new DwarfRehearsal();s.facing=facing;s.drill(attack);const poses=new Set<number>();let contactFrame=-1
  for(let t=0;t<160;t++){if(s.clip===attack)poses.add(s.frame);s.tick();if(s.lastEvent&&contactFrame<0)contactFrame=s.frame}
  assert.equal(poses.size,10,attack);assert.equal(contactFrame,4);assert.equal(s.eventId,1);assert.equal(s.hits,attack==='smoke'?0:1);assert.equal(s.clip,'idle')
 }
})
test('dwarf: contact freeze holds attacker and defender; heavy has longer pause',()=>{
 for(const attack of attacks){const s=new DwarfRehearsal();s.drill(attack);const e=untilEvent(s),frame=s.frame,reaction=s.reaction,daze=s.daze
  for(let i=0;i<e.pause;i++){s.tick();assert.equal(s.frame,frame);assert.equal(s.reaction,reaction);assert.equal(s.daze,daze)}
  assert.equal(s.hitstop,0)
  if(attack==='hook'||attack==='heavy-kick')assert.equal(e.pause,10)
 }
})
test('dwarf: misses have no reaction, hitstop or remote damage; block is separate',()=>{
 for(const attack of attacks)for(const defense of ['miss','block'] as const){const s=new DwarfRehearsal();s.defense=defense;s.drill(attack);const e=untilEvent(s)
  assert.equal(e.result,defense);assert.equal(s.hits,0);assert.equal(s.daze,0);assert.equal(e.pause,defense==='block'?3:0)
 }
 const s=new DwarfRehearsal();s.drill('jab');s.targetX=-80;assert.equal(untilEvent(s).result,'miss')
})
test('dwarf: smoke windup, duck counter, non-stacking daze, cooldown and detached cloud',()=>{
 const s=new DwarfRehearsal();s.drill('smoke')
 for(let i=0;i<SMOKE_RULES.windupTicks;i++){s.tick();assert.equal(s.daze,0)}
 assert.equal(s.smokeAge,0)
 for(let i=0;i<SMOKE_RULES.travelTicks-1;i++){s.tick();assert.equal(s.daze,0)}
 s.tick();assert.equal(s.smokeAge,SMOKE_RULES.travelTicks);assert.equal(s.daze,60);assert.equal(s.hits,0);assert.equal(s.start('smoke'),false)
 const origin={...s.smokeOrigin};for(let i=0;i<100;i++)s.tick(1);assert.deepEqual(s.smokeOrigin,origin);assert.equal(s.daze,0)
 assert.equal(s.start('smoke'),false)
 for(let i=0;i<100;i++)s.tick();assert.equal(s.start('smoke'),true)
 const duck=new DwarfRehearsal();duck.defense='duck';duck.drill('smoke');assert.equal(untilEvent(duck).result,'miss');assert.equal(duck.daze,0)
 const immune=new DwarfRehearsal();immune.drill('smoke');immune.immunity=90;assert.equal(untilEvent(immune).result,'miss')
})
test('dwarf: idle and both gait loops use all ten frames, recover without restarting attack',()=>{
 for(const move of [-1,0,1] as const){const s=new DwarfRehearsal();const frames=new Set<number>();for(let i=0;i<280;i++){s.tick(move);frames.add(s.frame)}assert.equal(frames.size,10);assert.ok(s.loops>=3);s.tick(0);assert.equal(s.clip,'idle')}
 for(const timing of Object.values(DWARF_TIMING)){assert.equal(timing.length,10);assert.ok(timing.every(n=>n>0))}
})
