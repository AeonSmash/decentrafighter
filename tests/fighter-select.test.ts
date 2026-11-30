import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {FIGHTER_CARDS,SELECT_FIGHTERS,MUSIC_CHOICES,MUSIC_TRACKS,musicGain,advanceMusicGain,selectTimeLabel,portraitUvs,nextRosterItem,randomFightMusic} from '../src/fighter-select'
test('automatic music chooses either installed track and never silent off',()=>{
 assert.equal(randomFightMusic(()=>0),'neon-rush');assert.equal(randomFightMusic(()=>.4999),'neon-rush')
 assert.equal(randomFightMusic(()=>.5),'rigger-strings');assert.equal(randomFightMusic(()=>.9999),'rigger-strings')
})
test('selection only offers installed fighters and preserves physical key differences',()=>{
 assert.deepEqual(SELECT_FIGHTERS,['tendai','ember-dwarf','ontherise','chrono-t','empress-trash'])
 assert.match(FIGHTER_CARDS.tendai.moves(true).join(),/SPACE/);assert.match(FIGHTER_CARDS.tendai.moves(false).join(),/SPACE/)
 assert.match(FIGHTER_CARDS['ember-dwarf'].moves(true).join(),/Fire breath/)
 assert.deepEqual(portraitUvs('tendai'),[0,0,0,1,.5,1,.5,0]);assert.deepEqual(portraitUvs('ember-dwarf'),[.5,0,.5,1,1,1,1,0])
 assert.equal(selectTimeLabel(12),'4:40');assert.equal(selectTimeLabel(400),'0:00')
})
test('WASD selection works now and across future short roster rows',()=>{
 for(const direction of ['down','right'] as const){assert.equal(nextRosterItem('tendai',direction,SELECT_FIGHTERS),'ember-dwarf');assert.equal(nextRosterItem('ember-dwarf',direction,SELECT_FIGHTERS),'ontherise');assert.equal(nextRosterItem('ontherise',direction,SELECT_FIGHTERS),'chrono-t');assert.equal(nextRosterItem('chrono-t',direction,SELECT_FIGHTERS),'empress-trash');assert.equal(nextRosterItem('empress-trash',direction,SELECT_FIGHTERS),'tendai')}
 for(const direction of ['up','left'] as const)assert.equal(nextRosterItem('tendai',direction,SELECT_FIGHTERS),'empress-trash')
 const future=['a','b','c','d','e']
 assert.equal(nextRosterItem('b','down',future,3),'e');assert.equal(nextRosterItem('e','up',future,3),'b')
 assert.equal(nextRosterItem('c','down',future,3),'e');assert.equal(nextRosterItem('d','down',future,3),'a')
 assert.equal(nextRosterItem('a','left',future,3),'e');assert.equal(nextRosterItem('e','right',future,3),'a')
 const a=readFileSync('public/audio/ui/fighter-select.ogg'),b=readFileSync('scene/assets/audio/ui/fighter-select.ogg')
 assert.equal(a.subarray(0,4).toString(),'OggS');assert.deepEqual(a,b)
})
test('music ducking leaves cues audible and mutes without disabling combat sounds',()=>{
 assert.equal(musicGain(.35,'fighting',true),0);assert.equal(musicGain(.35,'paused'),0);assert.equal(musicGain(.35,'away'),0)
 assert.ok(musicGain(.35,'countdown')<musicGain(.35,'fighting'));assert.equal(musicGain(0,'menu'),0)
 assert.equal(MUSIC_TRACKS.off.file,'');assert.deepEqual(MUSIC_CHOICES,['neon-rush','rigger-strings','off'])
 assert.equal(advanceMusicGain(1,.28,-.01),1);assert.equal(advanceMusicGain(.5,0,NaN),.5)
 assert.equal(advanceMusicGain(.5,0,10),0);assert.ok(advanceMusicGain(.5,0,1/60)<.5)
})
test('menu artwork and music have identical browser and native copies, bounded textures and Ogg sources',()=>{
 const manifest=JSON.parse(readFileSync('assets/ui/fighter-select-v1/manifest.json','utf8'))
 const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex')
 for(const f of manifest.files){assert.ok(f.size.every((x:number)=>x<=1024));assert.equal(hash(readFileSync('public/art/fighter-select-v1/'+f.file)),f.sha256);assert.equal(hash(readFileSync('scene/assets/art/fighter-select-v1/'+f.file)),f.sha256)}
 const music=JSON.parse(readFileSync('assets/audio/fight-music-v1/provenance.json','utf8'));assert.equal(music.newGeneration,false)
 for(const f of music.tracks){assert.ok(f.file.endsWith('.ogg'));assert.equal(hash(readFileSync('public/audio/music/'+f.file)),f.sha256);assert.equal(hash(readFileSync('scene/assets/audio/music/'+f.file)),f.sha256)}
})
