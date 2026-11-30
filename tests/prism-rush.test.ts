import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel,advanceThroneDeadline,stepThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,attackBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {RiseLive} from '../src/ontherise-live'
import {rushArt} from '../src/ontherise-rush'
import {combatEventSounds} from '../src/duel-feedback'
import {PRISM_RUSH,prismRushFrame} from '../vendor/ruwa/src/combat/prism-rush'

function setup(dir:1|-1=1,gap=72,encounter:1|2|3=1){
 const d=createThroneDuel(true,'run',0,'ontherise');d.phase='fighting';d.encounter=encounter
 const s=d.combat,[h,e]=s.fighters;h.x=dir===1?120:240;e.x=h.x+dir*gap;h.facing=dir;e.facing=-dir as 1|-1
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[encounter-1]
 const art=new RiseLive();art.sample(d)
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...other}});return {view:art.sample(d)!,frozen}}
 return {d,s,h,e,art,tick}
}
test('Prism Rush advances a bounded step and confirms two separate contacts against all enemies, both facings',()=>{
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const){
  const t=setup(dir,72,enemy),start=t.h.x,hp=t.e.hp,contacts:any[]=[],seen=new Set<number>();let last=t.art.sample(t.d)!,maxJump=0
  t.tick({x:dir,fireball:true});assert.equal(t.h.attack?.move,'prism-rush')
  for(let i=0;i<230;i++){
   const {view,frozen}=t.tick();if(frozen)assert.deepEqual(view,last)
   maxJump=Math.max(maxJump,Math.hypot(view.partner.x-last.partner.x,view.partner.y-last.partner.y));last=view
   const ev=t.s.events.find(e=>e.kind==='hit'&&e.move==='prism-rush'&&!seen.has(e.id));if(!ev)continue;seen.add(ev.id)
   contacts.push({tick:t.h.attack!.frame,pose:prismRushFrame(t.h.attack!.frame),pause:t.s.hitStop,zone:t.e.impact!.zone})
   assert.equal(t.e.impact!.age,0);assert.ok(attackBox(t.h));assert.ok(t.e.stun)
   assert.equal(view.hero.path,'ontherise-rush-v1/rush.png')
   if(ev.strike===2){assert.equal(view.partner.cell.pose,5);assert.ok(t.e.knockdown)}
  }
  assert.deepEqual(contacts,[{tick:22,pose:3,pause:10,zone:'head'},{tick:42,pose:5,pause:15,zone:'head'}])
  assert.equal(hp-t.e.hp,25);assert.equal(Math.round((t.h.x-start)*dir),12);assert.ok(maxJump<13,maxJump+' partner movement')
  assert.equal(t.h.attack,null);assert.equal(last.partner.facing,-t.h.facing);assert.equal(last.partner.depth,2)
  const hits=t.s.events.filter(e=>e.kind==='hit'&&e.move==='prism-rush');assert.deepEqual(combatEventSounds(hits,360,enemy,false,true).map(x=>x.file),['tendai-hit-09','tendai-hit-08'])
 }
})
test('Guard and range defeat the rush, a blocked palm never grants the companion hit, holding cannot repeat',()=>{
 for(const dir of [1,-1] as const)for(const mode of ['block','miss','held'] as const){
  const t=setup(dir,mode==='miss'?155:72),hp=t.e.hp;t.e.stationaryGuard=mode==='block'
  for(let i=0;i<350;i++)t.tick(i===0||mode==='held'?{x:dir,fireball:true}:{},mode==='block'?{x:dir}:{})
  assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.move==='prism-rush').length,1)
  if(mode!=='held'){assert.equal(t.e.hp,hp);assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='prism-rush').length,0)}
  if(mode==='block')assert.equal(t.s.events.filter(e=>e.kind==='block'&&e.move==='prism-rush').length,1)
 }
 const t=setup();t.tick({x:1,fireball:true});for(let i=0;i<115;i++)t.tick();t.tick({x:1,fireball:true});assert.equal(t.h.attack,null);assert.ok(t.h.rushCooldown!>0)
})
test('The follow-up cannot hit a dead, displaced or different-plane target; interruption remounts Ganana',()=>{
 for(const mode of ['dead','escape','plane','interrupt'] as const){
  const t=setup();if(mode==='dead')t.e.hp=9;t.tick({x:1,fireball:true})
  for(let i=0;i<200;i++){
   if(t.h.attack?.frame===30){if(mode==='escape')t.e.x=320;if(mode==='plane')t.e.plane='other';if(mode==='interrupt'){t.e.stun=0;t.e.invulnerable=0;t.e.x=t.h.x+t.h.facing*40}}
   t.tick({},mode==='interrupt'&&t.h.attack?.frame===30?{lp:true}:{})
  }
  assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='prism-rush').length,1,mode)
  if(mode==='interrupt')assert.ok(t.h.hp<t.h.maxHp)
  const v=t.art.sample(t.d)!;assert.equal(v.partner.facing,-t.h.facing);assert.equal(v.partner.depth,2)
 }
})
test('Crouch/back/neutral/forward intent stays distinct and cooldown belongs only to the rush',()=>{
 for(const dir of [1,-1] as const){
  for(const [x,down,move] of [[dir,true,'double-trouble'],[-dir,false,'hypnosis'],[0,false,'twin-tempest'],[dir,false,'prism-rush']] as const){const t=setup(dir);t.tick({x,down,...(!down&&x?{fireball:true}:{uppercut:true})});assert.equal(t.h.attack?.move,move)}
  const t=setup(dir);t.h.rushCooldown=PRISM_RUSH.cooldown;t.tick({x:-dir,fireball:true});assert.equal(t.h.attack?.move,'hypnosis')
 }
})
test('Ten aligned poses per clip use one scale, exact guard seams and identical browser/native pixels',()=>{
 const pack=JSON.parse(readFileSync('assets/animations/ontherise-rush-v1/packing.json','utf8'))
 for(const [name,clip] of Object.entries(rushArt.clips)){
  assert.equal(clip.length,10);assert.equal(new Set(pack[name].map((x:any)=>x.scale)).size,1)
  for(const c of clip){assert.equal(c.w,192);assert.equal(c.h,192);assert.ok(c.x+c.w<=1024&&c.y+c.h<=768)}
  for(const p of pack[name]){assert.ok(p.bounds[0]>0&&p.bounds[2]<192&&p.bounds[1]>0&&p.bounds[3]<192);if(name==='ontherise')assert.ok(Math.abs(p.bounds[3]-168)<=1)}
 }
 assert.equal(pack.ontherise[0].sha256,pack.ontherise[9].sha256)
 assert.deepEqual(readFileSync('public/art/ontherise-rush-v1/rush.png'),readFileSync('scene/assets/art/ontherise-rush-v1/rush.png'))
})
test('A timeout during the assist settles the move and companion without inflicting post-deadline damage',()=>{
 const t=setup();t.tick({x:1,fireball:true});for(let i=0;i<70&&(t.h.attack?.frame??0)<30;i++)t.tick()
 assert.ok(t.art.sample(t.d)!.partner.path.includes('rush'));const hp=t.e.hp
 advanceThroneDeadline(t.d,292)
 for(let i=0;i<200;i++){stepThroneDuel(t.d,{...NO_INPUT});t.art.sample(t.d)}
 assert.equal(t.d.phase,'defeat');assert.equal(t.e.hp,hp);assert.equal(t.h.attack,null)
 const p=t.art.sample(t.d)!.partner;assert.equal(p.path,'ontherise-v2/double-trouble.png');assert.equal(p.facing,-t.h.facing)
})
