import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseThrow} from '../src/throw-rehearsal'
import {createThroneDuel,advanceThroneDeadline,pauseThroneDuel,stepThroneDuel} from '../src/throne-duel'
import {NO_INPUT,stepCombat} from '../vendor/ruwa/src/combat/runtime'
import {DuelInput} from '../src/duel-input'
import {directWithThrows} from '../src/enemy-throws'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {throwArt} from '../src/paired-throw-art'
const cast=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
test('each current actor can throw and be thrown in both directions: one landing receipt, sound and hold',()=>{
 for(const enemy of cast)for(const role of ['hero','enemy'])for(const facing of [-1,1] as const){
  const take=rehearseThrow(enemy,role,facing),hit=take.events.filter(e=>e.kind==='hit')
  assert.equal(hit.length,1);assert.equal(hit[0].damage,role==='hero'?18:20)
  assert.equal(take.events.filter(e=>e.kind==='slam').length,1)
  const held=take.frames.filter(f=>f.grab);assert.equal(held.length,48)
  for(const f of held)assert.deepEqual(f.hp,[140,180])
  const stop=take.frames.filter(f=>f.hitStop);assert.equal(stop.length,11)
  for(const f of stop)assert.deepEqual(f.cells,stop[0].cells)
  assert.equal(take.frames.flatMap(f=>f.sounds).filter(c=>c.name==='land').length,1)
  assert.equal(take.frames.at(-1)!.grab,null)
  assert.ok(take.frames.some(f=>f.cells.some(c=>c.pose===(role==='hero'?15:46))))
 }
})
test('guard is throwable; jump, range and strike interrupt the unarmored grab',()=>{
 assert.equal(rehearseThrow('curtain-rigger','hero',1,'guard').events.filter(e=>e.kind==='slam').length,1)
 for(const scenario of ['jump','miss','interrupt'])assert.equal(rehearseThrow('curtain-rigger','hero',1,scenario).events.filter(e=>e.kind==='slam').length,0,scenario)
})
test('shared contact registration meets at the authored grip until release',()=>{
 for(const role of ['hero','enemy'])for(const enemy of cast){
  if(role==='enemy'&&enemy==='midnight-marionette')continue // Tethers, not a skin-to-skin grip.
  const t=rehearseThrow(enemy,role),a=role==='hero'?0:1,b=1-a
  for(const f of t.frames.filter(f=>f.grab&&(role==='hero'||f.grab.frame/f.grab.duration>=.10)&&f.grab.frame/f.grab.duration<(role==='enemy'&&enemy==='curtain-rigger'?.60:.65))){
   const ac=f.cells[a],bc=f.cells[b],ag=(ac.cell as any).grip,bg=(bc.cell as any).grip
   assert.ok(Math.abs(ac.x+ac.facing*ag.x-bc.x-bc.facing*bg.x)<.001)
   assert.ok(Math.abs(ac.y+ag.y-bc.y-bg.y)<.001)
  }
 }
})
function caught(){const d=createThroneDuel();d.phase='fighting';const [h,e]=d.combat.fighters;h.x=150;e.x=190
 for(let i=0;i<20;i++)stepCombat(d.combat,{0:{...NO_INPUT,grab:true},2:{...NO_INPUT}})
 assert.ok(d.combat.grab);return d}
test('held throw does not repeat, pause preserves pairing, expiry and retry clear both roles',()=>{
 const d=caught();pauseThroneDuel(d,true);const before=JSON.stringify(d.combat);for(let i=0;i<30;i++)stepThroneDuel(d,{...NO_INPUT});assert.equal(JSON.stringify(d.combat),before)
 advanceThroneDeadline(d,300);assert.equal(d.phase,'defeat');assert.equal(d.combat.grab,null)
 for(const f of d.combat.fighters){assert.equal(f.grabbedBy,null);assert.equal(f.caughtMotion,undefined)}
 const r=caught();for(let i=0;i<220;i++)stepCombat(r.combat,{0:{...NO_INPUT,grab:true},2:{...NO_INPUT}})
 assert.equal(r.combat.events.filter(e=>e.kind==='action'&&e.move==='throw-hp').length,1)
 const fresh=createThroneDuel(true,'run');assert.equal(fresh.combat.grab,null);assert.equal(fresh.phase,'countdown')
})
test('native grab consumes a short tap and discards stale held keys after focus loss',()=>{
 const i=new DuelInput();i.setFocus(true);i.observe({});i.observe({grab:{down:true,held:false,up:true}});assert.equal(i.consume().grab,true);assert.ok(!i.consume().grab)
 i.setFocus(false);i.setFocus(true);i.observe({});i.observe({grab:{held:true,down:false,up:false}});assert.ok(!i.consume().grab)
})
test('close-guard enemy grab warns first and commits its original direction',()=>{
 const d=createThroneDuel();d.phase='fighting';const [h,e]=d.combat.fighters;h.x=150;e.x=190;h.guarding=true;d.enemyThrowCooldown=0;d.director.stage='guard'
 for(let i=0;i<30;i++)directWithThrows(d,()=>({...NO_INPUT}))
 assert.equal(d.enemyThrow?.stage,'tell');assert.equal(e.specialBuffer,null)
 h.x=250;for(let i=0;i<48;i++)directWithThrows(d,()=>({...NO_INPUT}))
 assert.equal(d.combat.fighters[1].specialBuffer?.move,'throw-hp');assert.equal(d.combat.fighters[1].specialBuffer?.facing,-1)
})
test('wall throws land inside the arena and simultaneous grabs clash without damage',()=>{
 for(const facing of [-1,1] as const){const t=rehearseThrow('curtain-rigger','hero',facing,'wall');const hit=t.events.find(e=>e.kind==='slam')!;assert.ok(hit);assert.ok(hit.x>=16&&hit.x<=344)}
 const d=createThroneDuel();const [h,e]=d.combat.fighters;h.x=150;e.x=190
 for(let i=0;i<80;i++)stepCombat(d.combat,{0:{...NO_INPUT,grab:i===0},2:{...NO_INPUT,grab:i===0}})
 assert.equal(d.combat.grab,null);assert.equal(h.hp,140);assert.equal(e.hp,180)
})
test('a released projectile can interrupt a held throw without orphaning its receiver',()=>{
 const d=caught(),s=d.combat,[h,e]=s.fighters
 s.projectiles.push({id:++s.projectileSerial,owner:e.id,move:'fireball-lp',x:h.x,y:45,vx:0,width:24,height:24,life:4})
 stepCombat(s,{})
 assert.ok(h.hp<140);assert.equal(s.grab,null);assert.equal(e.grabbedBy,null);assert.equal(e.caughtMotion,undefined);assert.equal(e.hp,180)
 assert.ok(!s.events.some(e=>e.kind==='slam'))
})
test('browser and native atlases are byte-identical to their packed source hashes',()=>{
 for(const [id,c] of Object.entries(throwArt.characters)){
  const name=c.frames[0].sheet
  for(const path of id==='tendai'?[`public/art/scene/${name}`,`scene/assets/art/${name}`]:[`public/art/marionette-sprites/${name}`,`scene/assets/art/marionette-sprites/${name}`])assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),c.atlasSha256)
 }
})
