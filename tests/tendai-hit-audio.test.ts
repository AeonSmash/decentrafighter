import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {combatEventSounds} from '../src/duel-feedback'
import {tendaiContactSound} from '../src/tendai-hit-audio'
import {rehearseDescent} from '../src/descent-rehearsal'
import {rehearseImpact} from '../src/impact-rehearsal'
import type {PilotEvent,MoveId} from '../vendor/ruwa/src/combat/runtime'
const event=(move:MoveId):PilotEvent=>({id:1,frame:1,kind:'hit',actor:0,target:2,move,x:180,y:40})
test('owner uppercut and descent mappings follow real contacts in either facing',()=>{
 for(const dir of [-1,1] as const){
  const rise=rehearseImpact('uppercut-hp',dir,'hit').frames.flatMap(f=>f.sounds).filter(c=>c.name.startsWith('hit-'))
  assert.deepEqual(rise.map(c=>c.file),['tendai-hit-06','tendai-hit-07','tendai-hit-08'])
  const take=rehearseDescent('curtain-rigger',dir)
  const hits=take.events.filter(e=>e.descent&&e.kind==='hit')
  assert.equal(hits.length,4)
  assert.deepEqual(hits.map(e=>tendaiContactSound(e)),['tendai-hit-07','tendai-hit-06','tendai-hit-08-double',undefined])
  assert.equal(combatEventSounds([hits[2]]).filter(c=>c.file==='tendai-hit-08-double').length,1)
 }
})
test('normals, Tendai guard and throw impact use assigned files; enemy, miss and clinch do not',()=>{
 for(const prefix of ['','low-','air-'])for(const [move,n] of [['lp','04'],['hp','09'],['lk','07-short'],['hk','06']]){
  const e=event((prefix+move) as MoveId)
  const sounds=combatEventSounds([e],360,1)
  assert.equal(sounds.length,1);assert.equal(sounds[0].file,'tendai-hit-'+n)
  assert.equal(tendaiContactSound({...e,kind:'action'}),undefined)
  assert.equal(tendaiContactSound({...e,kind:'miss'}),undefined)
  assert.equal(tendaiContactSound({...e,actor:2,target:0}),undefined)
 }
 const e=event('hp')
 assert.equal(tendaiContactSound({...e,kind:'block',actor:2,target:0}),'tendai-hit-04')
 assert.equal(tendaiContactSound({...e,kind:'block'}),undefined)
 assert.equal(tendaiContactSound(event('throw-hp')),'tendai-hit-05')
 assert.equal(tendaiContactSound({...event('throw-lp'),clinch:true}),undefined)
 const pair=combatEventSounds([event('throw-hp'),{...event('throw-hp'),kind:'slam'}])
 assert.equal(pair.filter(c=>c.file==='tendai-hit-05').length,1)
})
test('Ogg clips decode, preserve finite double-hit timing and replace runtime WAV copies in both editions',()=>{
 const file=(name:string,scene=false)=>`${scene?'scene/assets':'public'}/audio/duel/tendai-hit-${name}.ogg`
 const clips=JSON.parse(readFileSync('assets/audio/tendai-hit-map-v1/manifest.json','utf8')).clips
 for(const clip of clips){
  const n=clip.name.replace('tendai-hit-',''),data=readFileSync(file(n))
  assert.equal(data.toString('ascii',0,4),'OggS');assert.deepEqual(data,readFileSync(file(n,true)))
  for(const scene of [false,true])assert.equal(existsSync(file(n,scene).replace('.ogg','.wav')),false)
  const pcm=execFileSync('../first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe',['-v','error','-i',file(n),'-f','f32le','-ar','32000','-ac','1','pipe:1'])
  assert.ok(Math.abs(pcm.length/4/32000-clip.duration)<=.032)
  let peak=0;for(let i=0;i<pcm.length;i+=4){const sample=pcm.readFloatLE(i);assert.ok(Number.isFinite(sample));peak=Math.max(peak,Math.abs(sample))}
  assert.ok(peak>.03&&peak<1)
 }
 const duration=(n:string)=>clips.find((c:{name:string})=>c.name==='tendai-hit-'+n).duration
 assert.equal(duration('08-double'),2*duration('08'));assert.equal(duration('07-short'),.245)
 assert.ok(duration('07-short')<duration('07'))
})
