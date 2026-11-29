import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,advanceThroneDeadline,duelEnemyVisible} from '../src/throne-duel'
import {NO_INPUT,stepCombat,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {ChronoLive,chronoSheets,chronoArt} from '../src/chrono-live'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {configurePlayable} from '../src/playable-fighter'
import {DwarfFighterArt} from '../src/dwarf-fighter-art'
import {chronoEffects} from '../src/chrono-effects'
import {probeChronoRun} from '../tools/probe-chrono-run'

function fixture(dir:1|-1=1,encounter:1|2|3=1,gap=40){
 const d=createThroneDuel(true,'run',0,'chrono-t');d.phase='fighting';d.encounter=encounter
 const s=d.combat,[h,e]=s.fighters;h.x=dir===1?120:240;e.x=h.x+dir*gap;h.facing=dir;e.facing=-dir as 1|-1;e.hp=e.maxHp=240
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[encounter-1]
 const live=new ChronoLive(),cast=new CurtainSpriteSelector()
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...other}});cast.sample(d);return live.sample(d)!}
 return {d,s,h,e,live,cast,tick}
}
test('Chrono grips, contact pauses and chosen throw direction work on all three enemies in both facings',()=>{
 for(const encounter of [1,2,3] as const)for(const dir of [1,-1] as const)for(const throwDir of [dir,-dir]){
  const t=fixture(dir,encounter);t.tick({grab:true});for(let i=0;i<80&&!t.s.grab?.interactive;i++)t.tick();assert.ok(t.s.grab?.interactive)
  for(let i=0;i<15;i++)t.tick();t.tick({lp:true});for(let i=0;i<50&&!t.s.hitStop;i++)t.tick()
  const contact=t.live.sample(t.d)!;assert.ok(contact.enemy);assert.ok(t.s.events.some(e=>e.kind==='hit'&&e.clinch))
  for(let i=0;i<6;i++)assert.deepEqual(t.tick(),contact)
  for(let i=0;i<100&&(t.s.hitStop||t.s.grab?.interactive?.strike||t.s.grab?.interactive?.idle!<14);i++)t.tick()
  t.tick({x:throwDir});let raised=false;const poses=new Set<number>()
  for(let i=0;i<180;i++){const v=t.tick();if(t.h.throwMotion){poses.add(v.hero.cell.pose!);raised ||= !!v.enemy&&v.enemy.y>10}for(const p of [v.hero,v.enemy].filter(Boolean)){assert.ok(Number.isFinite(p!.x)&&Number.isFinite(p!.y));assert.ok(p!.cell.y+p!.cell.h<=p!.height)}}
  assert.ok(raised);assert.equal(poses.size,10);assert.equal(t.s.grab,null);assert.equal(t.e.grabbedBy,null);assert.ok(t.s.events.some(e=>e.kind==='slam'))
  assert.equal(Math.sign(t.e.x-t.h.x),throwDir);assert.equal(t.h.facing,throwDir)
 }
})
test('incoming throws and hit reactions use Chrono artwork throughout',()=>{
 for(const encounter of [1,2,3] as const){const t=fixture(1,encounter);t.e.specialBuffer={move:'throw-hp',remaining:2,facing:-1};let captured=false
  for(let i=0;i<180;i++){const v=t.tick();captured ||= t.h.grabbedBy!==null;assert.ok(v.hero.path.startsWith('chrono-t-v1/'))}
  assert.ok(captured);assert.equal(t.h.grabbedBy,null);assert.ok(t.h.hp<140)
 }
})
test('time stop holds the exact enemy pose and AI until release',()=>{
 for(const encounter of [1,2,3] as const){const t=fixture(1,encounter,60);t.tick({uppercut:true,x:-1});for(let i=0;i<60&&!t.e.timeFrozen;i++)t.tick();assert.ok(t.e.timeFrozen)
  const pose=t.cast.sample(t.d);for(let i=0;i<25;i++){t.tick();assert.deepEqual(t.cast.sample(t.d).frame,pose.frame)}
 }
})
test('Chrono persists through the full encounter sequence and finisher; timeout clears time freeze and paired motion',()=>{
 const d=createThroneDuel(false,'run',7,'chrono-t');advanceThroneRunClock(d,3);d.combat.fighters[0].hp=101
 for(let i=1;i<=2;i++){d.combat.fighters[1].hp=0;stepThroneDuel(d,{...NO_INPUT});for(let n=0;n<90;n++)stepThroneDuel(d,{...NO_INPUT});assert.equal(d.combat.fighters[0].chronoStyle,true);assert.equal(d.combat.fighters[0].hp,101)}
 assert.equal(d.encounter,3);assert.equal(duelEnemyVisible(d),false);for(let i=0;i<120;i++)stepThroneDuel(d,{...NO_INPUT});assert.equal(duelEnemyVisible(d),true)
 d.combat.fighters[1].hp=0;stepThroneDuel(d,{...NO_INPUT});stepThroneDuel(d,{...NO_INPUT});stepThroneDuel(d,{...NO_INPUT,uppercut:true});assert.equal(d.finale?.cast,true);assert.equal(d.combat.fighters[0].attack?.move,'chrono-meteor');advanceThroneDeadline(d,14);assert.equal(d.phase,'victory')
 const t=fixture(1,1,56);t.tick({uppercut:true});for(let i=0;i<50&&!t.s.twinPair;i++)t.tick();assert.ok(t.s.twinPair);t.e.timeFrozen=42;t.e.timeSource=0
 advanceThroneDeadline(t.d,292);assert.equal(t.d.phase,'defeat');assert.equal(t.s.twinPair,undefined);assert.equal(t.e.grabbedBy,null);assert.equal(t.e.timeFrozen,undefined)
 configurePlayable(t.h,'tendai');assert.equal(t.h.chronoStyle,undefined)
})
test('all 31 Chrono clips have ten bounded frames and browser/native files match within the texture budget',()=>{
 assert.equal(Object.keys(chronoArt.clips).length,31)
 for(const frames of Object.values(chronoArt.clips)){assert.equal(frames.length,10);for(const f of frames){const size=chronoSheets[('chrono-t-v1/'+f.sheet) as keyof typeof chronoSheets];assert.ok(f.x+f.w<=size.width&&f.y+f.h<=size.height)}}
 assert.ok(Object.values(chronoSheets).reduce((sum,x)=>sum+x.width*x.height*4,0)<=54*1024*1024)
 for(const path of Object.keys(chronoSheets))assert.deepEqual(readFileSync('public/art/'+path),readFileSync('scene/assets/art/'+path))
})
test('dwarf held guard stays braced instead of cycling into guard recovery',()=>{
 const t=fixture();configurePlayable(t.h,'ember-dwarf');t.h.guarding=true;const a=new DwarfFighterArt()
 for(let i=0;i<120;i++)assert.equal(a.sample(t.h,i).frame,2)
 t.h.crouching=true;for(let i=120;i<240;i++){const p=a.sample(t.h,i);assert.equal(p.clip,'block-low');assert.equal(p.frame,2)}
})
test('Wonder Wall aborts extra strikes on block and returns the crew when interrupted',()=>{
 const t=fixture(1,1,86);t.tick({fireball:true});for(let i=0;i<23;i++){t.tick();chronoEffects(t.d)}
 const before=chronoEffects(t.d).filter(f=>f.path);assert.ok(before.length>0)
 t.h.attack=null;t.h.stun=20;t.tick();const returning=chronoEffects(t.d).filter(f=>f.path);assert.equal(returning.length,before.length)
 for(let i=0;i<24;i++){t.tick();chronoEffects(t.d)}assert.equal(chronoEffects(t.d).filter(f=>f.path).length,0)
})
test('ordinary Chrono controls complete both underlings, reveal and optional finisher inside five minutes',()=>{
 const r=probeChronoRun(20);assert.equal(r.phase,'victory');assert.deepEqual(r.stages,[1,2,3]);assert.ok(r.finisher);assert.ok(r.seconds<300);assert.ok(r.hp>0)
})
