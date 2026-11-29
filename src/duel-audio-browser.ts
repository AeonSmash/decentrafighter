import {SOUND_NAMES,duelAudioFile,type DuelSound,type SoundCue} from './duel-feedback'

export class BrowserDuelAudio {
 onPlay:(cues:SoundCue[])=>void=()=>{}
 private context:AudioContext|null=null
 private buffers=new Map<DuelSound,AudioBuffer>()
 private voices=new Set<AudioBufferSourceNode>()
 private loading:Promise<void>|null=null
 muted=false;played=0;error=''
 readonly openingPlayed:DuelSound[]=[]
 get ready(){return this.buffers.size===SOUND_NAMES.length}
 get active(){return this.ready&&this.context?.state==='running'}
 async preload(){
  try{
   this.context??=new AudioContext()
   this.loading??=Promise.all(SOUND_NAMES.map(async name=>{
    const response=await fetch(`/audio/duel/${duelAudioFile(name)}`);if(!response.ok)throw new Error(`Sound ${name}: ${response.status}`)
    this.buffers.set(name,await this.context!.decodeAudioData(await response.arrayBuffer()))
   })).then(()=>{})
   await this.loading
  }catch(error){this.error=String(error)}
 }
 async unlock(){
  const loading=this.preload()
  try{await this.context?.resume();await loading}catch(error){this.error=String(error)}
 }
 play(cues:SoundCue[]){
  this.onPlay(cues)
  if(this.muted||!this.context||this.context.state!=='running')return
  for(const cue of cues){
   const buffer=this.buffers.get(cue.file??cue.name);if(!buffer)continue
   if(this.voices.size>=12){const oldest=this.voices.values().next().value!;oldest.stop();this.voices.delete(oldest)}
   const source=this.context.createBufferSource(),gain=this.context.createGain(),pan=this.context.createStereoPanner()
   source.buffer=buffer;gain.gain.value=cue.volume*.7;pan.pan.value=cue.pan
   source.connect(gain).connect(pan).connect(this.context.destination)
   this.voices.add(source);source.onended=()=>{this.voices.delete(source);source.disconnect();gain.disconnect();pan.disconnect()}
   source.start();this.played++
   if(cue.name.startsWith('countdown-')||cue.name==='fight-start'){this.openingPlayed.push(cue.name);if(this.openingPlayed.length>16)this.openingPlayed.shift()}
  }
 }
 stop(){for(const source of this.voices)source.stop();this.voices.clear()}
 toggle(){this.muted=!this.muted;if(this.muted)this.stop();else void this.unlock()}
}
