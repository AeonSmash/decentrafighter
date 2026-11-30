import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import roster from '../src/art/selection-cheers.json'
import {SelectionCheerQueue} from '../src/selection-cheers'
test('rapid selection only speaks the latest fighter and cancellation drops pending audio',()=>{
 const t={file:'t.ogg',line:'Yeah!'},d={file:'d.ogg',line:'Aye!'}
 const q=new SelectionCheerQueue({tendai:[t],'ember-dwarf':[d]})
 q.queue('tendai',0);q.queue('ember-dwarf',100)
 assert.equal(q.take(140),null);assert.equal(q.take(240),d);assert.equal(q.take(500),null)
 q.queue('tendai',600);q.cancel();assert.equal(q.take(1000),null)
})
test('each fighter cycles all four cheers without immediate repeats across bags',()=>{
 const clips=Array.from({length:4},(_,i)=>({file:`${i}.ogg`,line:String(i)}))
 const q=new SelectionCheerQueue({tendai:clips,'ember-dwarf':clips},()=>.5)
 const picks:unknown[]=[]
 for(let i=0;i<8;i++){q.queue('tendai',i*1000);picks.push(q.take(i*1000+140))}
 assert.equal(new Set(picks.slice(0,4)).size,4);assert.equal(new Set(picks.slice(4)).size,4)
 for(let i=1;i<picks.length;i++)assert.notEqual(picks[i],picks[i-1])
 q.queue('ember-dwarf',9000);assert.ok(q.take(9140))
})
test('installed cheer banks contain four verified identical native/browser Ogg assets',()=>{
 const manifest={files:[...JSON.parse(readFileSync('assets/audio/selection-cheers-v1/mastering-manifest.json','utf8')).files,...JSON.parse(readFileSync('assets/audio/roster-voices-v1/mastering-manifest.json','utf8')).files]}
 assert.equal(roster['ember-dwarf'].length,4);assert.equal(roster.tendai.length,4)
 for(const clips of Object.values(roster)){
  assert.equal(clips.length,4)
  for(const clip of clips){
   const row=manifest.files.find((f:{file:string})=>f.file===clip.file);assert.ok(row)
   const browser=readFileSync('public/audio/selection/'+clip.file),native=readFileSync('scene/assets/audio/selection/'+clip.file)
   assert.equal(browser.subarray(0,4).toString(),'OggS');assert.deepEqual(browser,native)
   assert.equal(createHash('sha256').update(browser).digest('hex'),row.sha256)
   assert.equal(row.line,clip.line);assert.ok(row.durationSeconds>0.2&&row.durationSeconds<4)
  }
 }
})
