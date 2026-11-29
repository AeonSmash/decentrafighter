import {MUSIC_TRACKS,musicGain,advanceMusicGain,type FightMusic} from './fighter-select'
/** One local music voice, independent of the bounded impact pool. */
export class BrowserFightMusic {
 selected:FightMusic='neon-rush';volume=.35;playing=false;error=''
 private audio=new Audio();private loaded='';private request=0;private muted=false
 constructor(){this.audio.loop=true;this.audio.preload='none';this.audio.addEventListener('error',()=>{this.error='Music unavailable. You can still fight.';this.playing=false})}
 async play(track=this.selected){
  this.selected=track;const token=++this.request;this.error=''
  if(track==='off'){this.stop();return}
  const file=MUSIC_TRACKS[track].file
  if(this.loaded!==file){this.audio.pause();this.audio.src='/audio/music/'+file;this.loaded=file}
  this.audio.volume=musicGain(this.volume,'menu',this.muted)
  try{await this.audio.play();if(token===this.request)this.playing=true}catch{if(token===this.request){this.error='Tap PREVIEW to enable music.';this.playing=false}}
 }
 stop(){this.request++;this.audio.pause();this.playing=false}
 update(dt:number,phase:string,muted:boolean){this.muted=muted;this.audio.volume=advanceMusicGain(this.audio.volume,musicGain(this.volume,phase,muted),dt)}
 snapshot(){return {selected:this.selected,playing:this.playing,volume:this.volume,outputVolume:this.audio.volume,error:this.error}}
}
