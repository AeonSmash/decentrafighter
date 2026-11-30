import {AudioSource,engine,Name,Transform,type Entity} from '@dcl/sdk/ecs'
import {MUSIC_TRACKS,musicGain,advanceMusicGain,randomFightMusic,type FightMusic} from '../../src/fighter-select'
/** Local-only background voice; never uses the impact voice pool. */
export class FightMusicPlayer {
 selected:FightMusic='neon-rush';volume=.35;playing=false
 private entity:Entity|null=null;private gain=0
 playRandom(){this.play(randomFightMusic())}
 play(track=this.selected){
  const changed=this.selected!==track;this.selected=track
  if(track==='off'){this.stop();return}
  if(this.entity===null){this.entity=engine.addEntity();Transform.create(this.entity);Name.create(this.entity,{value:'Local selected fight music'})}
  if(!this.playing||changed){this.gain=0;AudioSource.createOrReplace(this.entity,{audioClipUrl:'assets/audio/music/'+MUSIC_TRACKS[track].file,playing:true,loop:true,volume:0,global:true})}
  this.playing=true
 }
 stop(){if(this.entity!==null)AudioSource.stopSound(this.entity,true);this.playing=false;this.gain=0}
 update(dt:number,phase:string,muted:boolean){if(this.entity===null||!this.playing)return;this.gain=advanceMusicGain(this.gain,musicGain(this.volume,phase,muted),dt);const a=AudioSource.getMutable(this.entity);if(Math.abs((a.volume??0)-this.gain)>.002)a.volume=this.gain}
}
